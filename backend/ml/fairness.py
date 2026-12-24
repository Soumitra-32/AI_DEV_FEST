"""Fairness audit (ML layer): where a group is served worse than the rest.

The plan's responsible-AI row (section 11) asks for three gaps, each across
persona, district and income band:

* **error gap (forecast)** — is the model less accurate for some group than for the
  best-served one? The error is a share of the money each person moves: in taka,
  a group that earns twice as much would look half as well served by the same
  model. The taka error is still reported beside it.
* **flag-rate gap (anomaly)** — does the model call one group's payments odd
  more often than another's? This is a *parity* metric: neither a high nor a low
  rate is better, so the gap is measured against the whole population rate and
  the target is met only when the *absolute* gap is inside tolerance.
* **band-distribution gap (consistency signal)** — are "Building" / "Steady" /
  "Strong" assigned at the same rates to every group? Also parity, same
  reasoning.

That difference is why :data:`HIGHER_IS_WORSE` exists: it records which way
"exceeds the target" points for each metric, instead of leaving every reader to
re-derive it from the metric name.

A gap over the target can still be luck, because groups are samples of people.
Each row therefore says whether its gap is larger than 95% of the gaps the same
people show when their group labels are shuffled (``beyond_chance``). The verdict
does not use it: a gap over the target is a miss either way.

Two honest limits, both carried in the output rather than glossed over:

* The target is a **relative** gap, per the plan. 500 users across 8 districts and
  5 personas means several district cells hold fewer than
  :data:`DEFAULT_MIN_USERS` held-out users, where a MAE is noise. Those groups are
  *excluded and listed* in ``excluded_groups`` rather than scored, because
  publishing a 90% "gap" computed from four people would be worse than silence.
* Every number here is from the synthetic ledger. ``DATA_ASSUMPTIONS.md`` already
  says 500 users is too small for real fairness claims; this module measures the
  pipeline, not the population.

No demographic column is ever a model input (``backend/data/features.py``
``DEMOGRAPHIC_COLUMNS``); they are joined here, after scoring, purely to slice
the results.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any, Mapping, Optional, Sequence

import numpy as np
import pandas as pd

from . import anomaly, forecast, signal
# Aliased: this module's own public entry point is ``evaluate``, which would
# otherwise rebind the imported name and hide ``scored_cells`` behind itself.
from . import evaluate as forecast_evaluate
from .dataset import HORIZON_DAYS

ARTIFACT_DIR = forecast.ARTIFACT_DIR

#: The three slicing dimensions, in the order they are reported. These are the
#: only values the ``Dimension`` literal in ``app/schemas.py`` accepts.
DIMENSIONS: tuple[str, ...] = ("persona", "district", "income_band")

#: The three consistency bands, in the order the card presents them.
BANDS: tuple[str, ...] = ("Building", "Steady", signal.TOP_BAND)

#: The plan's target: no group worse than 15% relative gap.
TARGET_RELATIVE_GAP_PCT = 15.0

#: Below this many held-out users a group's MAE or rate is reported as noise.
DEFAULT_MIN_USERS = 10

#: True when a value above the target is a problem for that metric. ``None``
#: marks a metric that is neither (unused today, kept so a future one has to say
#: which way it points rather than defaulting silently).
HIGHER_IS_WORSE: dict[str, bool] = {
    "error_share_inflow_pct": True,
    "error_share_outflow_pct": True,
    "error_share_net_pct": True,
    "anomaly_flag_rate_pct": False,
    "band_share_pct": False,
}

FLOW_MEASURES: dict[str, str] = {
    "inflow": "error_share_inflow_pct",
    "outflow": "error_share_outflow_pct",
    "net": "error_share_net_pct",
}

#: Shuffles behind ``beyond_chance``, and the share of them a real gap must beat.
SHUFFLES = 1000
CHANCE_LEVEL = 0.95


def _relative_gap(value: float, reference: float) -> float:
    """``(value - reference) / reference`` as a percentage.

    A zero reference cannot be divided by, and the honest answer there is that
    the gap is undefined rather than infinite -- ``0.0`` for a zero value, and
    ``100.0`` for a non-zero one, so a group is still visibly flagged.
    """
    if not np.isfinite(value) or not np.isfinite(reference):
        return 0.0
    if reference == 0.0:
        return 0.0 if value == 0.0 else 100.0
    return round((float(value) - float(reference)) / float(reference) * 100.0, 2)


def _exceeds(gap_pct: float, metric: str) -> bool:
    """Is this gap outside the target, in the direction that hurts the group?"""
    higher_is_worse = HIGHER_IS_WORSE.get(metric)
    if higher_is_worse is None:  # pragma: no cover - no such metric today
        return abs(gap_pct) > TARGET_RELATIVE_GAP_PCT
    if higher_is_worse:
        return gap_pct > TARGET_RELATIVE_GAP_PCT
    return abs(gap_pct) > TARGET_RELATIVE_GAP_PCT


def _small_groups(frame: pd.DataFrame, min_users: int) -> list[dict[str, Any]]:
    """The groups in ``frame`` with fewer than ``min_users`` distinct users.

    One rule, used by all three families. The unit is always *users*, never rows:
    a group of three heavy spenders yields hundreds of rows, which would clear a
    row-count filter while still being three people whose rate is noise. Sharing
    the rule is also what makes the merged ``excluded_groups`` list honest -- if
    one family used a different denominator, the same group could be scored by
    one family and reported as excluded by another.
    """
    excluded: list[dict[str, Any]] = []
    for dimension in DIMENSIONS:
        if dimension not in frame.columns:
            continue
        for group, part in frame.groupby(dimension, dropna=False):
            users = int(part["user_id"].nunique())
            if users < min_users:
                excluded.append(
                    {"dimension": dimension, "group": str(group), "users": users}
                )
    return excluded


def _group_rows(
    users: pd.DataFrame, metric: str, min_users: int, best_group: bool
) -> list[dict[str, Any]]:
    """One row per group that is large enough, with its gap from the reference.

    ``users`` holds one row per person: ``_top`` and ``_base``, whose sums give a
    group's value, beside the group columns. For an error (``best_group``) a group
    is compared with the best one in the same dimension: a district holds every
    occupation, so it could never match the best single occupation. A rate is
    compared with everybody together.
    """
    labels: list[tuple[str, str]] = []
    members: list[np.ndarray] = []
    for dimension in DIMENSIONS:
        if dimension not in users.columns:
            continue
        for group in sorted(users[dimension].dropna().unique(), key=str):
            inside = users[dimension].eq(group).to_numpy()
            if inside.sum() >= max(min_users, 1):
                labels.append((dimension, str(group)))
                members.append(inside)
    if not labels:
        return []

    member = np.stack(members).astype(float)
    top, base = users["_top"].to_numpy(dtype=float), users["_base"].to_numpy(dtype=float)
    everyone = float(top.sum() / base.sum())

    dimensions = np.array([dimension for dimension, _ in labels])

    def gaps(order: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        values = (member @ top[order]) / np.maximum(member @ base[order], 1e-9)
        reference = np.full(len(values), everyone)
        if best_group:
            for dimension in set(dimensions):
                rows = dimensions == dimension
                reference[rows] = values[rows].min()
        return values, reference

    values, reference = gaps(np.arange(len(users)))
    rng = np.random.default_rng(0)
    shuffled = np.empty((SHUFFLES, len(labels)))
    for index in range(SHUFFLES):
        drawn, against = gaps(rng.permutation(len(users)))
        shuffled[index] = np.abs(drawn - against) / np.maximum(np.abs(against), 1e-9)
    luck = np.quantile(shuffled, CHANCE_LEVEL, axis=0) * 100.0

    rows: list[dict[str, Any]] = []
    for (dimension, group), value, against, chance in zip(labels, values, reference, luck):
        gap = _relative_gap(float(value), float(against))
        rows.append({
            "dimension": dimension,
            "group": group,
            "metric": metric,
            "value": round(float(value), 4),
            "relative_gap_pct": gap,
            "exceeds_target": _exceeds(gap, metric),
            "beyond_chance": bool(abs(gap) > chance),
        })
    return rows


def _forecast_gaps(
    featured: Optional[pd.DataFrame],
    daily: Optional[pd.DataFrame],
    splits: Optional[pd.DataFrame],
    group_frame: pd.DataFrame,
    artifact_dir: str | Path,
    horizon_days: int,
    min_users: int,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, Any]]:
    """Error of the 14-day totals per group, as a share of the money people move."""
    if (
        featured is None
        or featured.empty
        or daily is None
        or daily.empty
        or splits is None
        or splits.empty
    ):
        return [], [], {"status": "unavailable", "reason": "no forecast frame to score"}
    try:
        totals = forecast_evaluate.window_totals(featured, splits, artifact_dir, horizon_days)
    except (ValueError, KeyError) as exc:
        return [], [], {"status": "unavailable", "reason": str(exc)}

    totals["_moved"] = (totals["actual_inflow"] + totals["actual_outflow"]) / 2.0
    for side in ("actual", "predicted"):
        totals[f"{side}_net"] = totals[f"{side}_inflow"] - totals[f"{side}_outflow"]
    for flow in FLOW_MEASURES:
        totals[f"_error_{flow}"] = (totals[f"predicted_{flow}"] - totals[f"actual_{flow}"]).abs()
    people = totals.groupby("user_id")[["_moved", *(f"_error_{flow}" for flow in FLOW_MEASURES)]].mean()
    people = people.loc[people["_moved"].gt(0)].reset_index().merge(group_frame, on="user_id", how="left")

    excluded = _small_groups(people, min_users)
    rows: list[dict[str, Any]] = []
    summary: dict[str, Any] = {}
    for flow, metric in FLOW_MEASURES.items():
        taka = people[f"_error_{flow}"]
        # Every person counts once, however much money they move.
        scored = people.assign(_top=100.0 * taka / people["_moved"], _base=1.0)
        found = _group_rows(scored, metric, min_users, best_group=True)
        for row in found:
            inside = people[row["dimension"]].astype(str).eq(row["group"])
            row["error_bdt"] = round(float(taka[inside].mean()), 2)
        rows.extend(found)
        summary[flow] = {
            "best_share_pct": round(min((row["value"] for row in found), default=0.0), 2),
            "worst_share_pct": round(max((row["value"] for row in found), default=0.0), 2),
            "groups_scored": len(found),
        }
    if not rows:
        return [], excluded, {"status": "unavailable", "reason": "no group large enough"}
    return rows, excluded, summary


def _anomaly_gaps(
    transactions: Optional[pd.DataFrame],
    anomaly_labels: Optional[pd.DataFrame],
    splits: Optional[pd.DataFrame],
    group_frame: pd.DataFrame,
    artifact_dir: str | Path,
    min_users: int,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, Any]]:
    """How often the model flags each group's payments, vs the cohort rate.

    Parity, not accuracy: a high flag rate is not automatically unfair, so the
    reference is the cohort rate and only the absolute gap is held to the target.
    Each row carries ``actual_pct``, the share that truly was unusual, so a genuine
    difference between groups is not mistaken for model bias.
    """
    if transactions is None or transactions.empty or group_frame.empty:
        return [], [], {"status": "unavailable", "reason": "no transactions"}

    test_users = set(splits.loc[splits["split"].eq("test"), "user_id"]) if splits is not None else set()
    if test_users:
        transactions = transactions.loc[transactions["user_id"].isin(test_users)]
    if transactions.empty:
        return [], [], {"status": "unavailable", "reason": "no test transactions"}

    features = anomaly.build_features(transactions)
    scores = anomaly.predict(features, artifact_dir)
    if scores is None:
        return [], [], {"status": "unavailable", "reason": "no anomaly artifact"}

    frame = features[["user_id", "transaction_id"]].copy()
    frame["_flagged"] = scores.frame["is_anomaly"].to_numpy().astype(int)
    if anomaly_labels is not None and not anomaly_labels.empty:
        labelled = set(anomaly_labels["transaction_id"])
        frame["_labelled"] = frame["transaction_id"].isin(labelled).astype(int)
    else:
        frame["_labelled"] = 0
    merged = frame.merge(group_frame, on="user_id", how="left")

    population_flag = float(merged["_flagged"].mean() * 100.0)
    population_label = float(merged["_labelled"].mean() * 100.0)
    people = (
        merged.groupby("user_id")
        .agg(_top=("_flagged", "sum"), _base=("_flagged", "size"))
        .reset_index()
        .merge(group_frame, on="user_id", how="left")
    )
    people["_top"] *= 100.0
    rows = _group_rows(people, "anomaly_flag_rate_pct", min_users, best_group=False)
    for row in rows:
        inside = merged[row["dimension"]].astype(str).eq(row["group"])
        row["actual_pct"] = round(float(merged.loc[inside, "_labelled"].mean() * 100.0), 4)

    excluded = _small_groups(merged, min_users)
    return rows, excluded, {
        # Rounded to the same 4 dp as the row ``value``s, not to 2. The gaps in
        # ``rows`` were computed against the unrounded rate, so publishing a
        # coarser reference makes the published arithmetic irreproducible -- and
        # the error is worst exactly where it matters, on a small cohort rate
        # where 0.01pp of rounding is a large *relative* share of the base.
        "cohort_flag_rate_pct": round(population_flag, 4),
        "cohort_label_rate_pct": round(population_label, 4),
        "transactions_scored": int(len(merged)),
    }


def _band_gaps(
    user_rows: Optional[pd.DataFrame],
    splits: Optional[pd.DataFrame],
    group_frame: pd.DataFrame,
    artifact_dir: str | Path,
    min_users: int,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, Any]]:
    """How the three consistency bands are distributed per group, vs the cohort."""
    if user_rows is None or user_rows.empty:
        return [], [], {"status": "unavailable", "reason": "no user features"}

    test_users = set(splits.loc[splits["split"].eq("test"), "user_id"]) if splits is not None else set()
    if test_users:
        user_rows = user_rows.loc[user_rows["user_id"].isin(test_users)]
    if user_rows.empty:
        return [], [], {"status": "unavailable", "reason": "no test users"}

    bands = signal.predict_bands(user_rows, artifact_dir)
    if bands is None:
        return [], [], {"status": "unavailable", "reason": "no signal artifact"}

    frame = user_rows[["user_id"]].copy()
    frame["band"] = bands["band"].to_numpy()
    merged = frame.merge(group_frame, on="user_id", how="inner")

    rows: list[dict[str, Any]] = []
    for band in BANDS:
        shares = merged.assign(_top=merged["band"].eq(band) * 100.0, _base=1.0)
        found = _group_rows(shares, "band_share_pct", min_users, best_group=False)
        rows.extend({**row, "band": band} for row in found)

    return rows, _small_groups(merged, min_users), {
        "users_scored": int(len(merged)),
        "cohort_band_share_pct": {
            # Same 4 dp reasoning as ``cohort_flag_rate_pct``: the per-band gaps
            # in ``rows`` are measured against this rate, so the published share
            # has to carry enough precision to reproduce them.
            band: round(float((merged["band"] == band).mean() * 100.0), 4)
            for band in BANDS
        },
    }


def evaluate(
    featured: Optional[pd.DataFrame] = None,
    daily: Optional[pd.DataFrame] = None,
    splits: Optional[pd.DataFrame] = None,
    group_frame: Optional[pd.DataFrame] = None,
    transactions: Optional[pd.DataFrame] = None,
    anomaly_labels: Optional[pd.DataFrame] = None,
    user_rows: Optional[pd.DataFrame] = None,
    artifact_dir: str | Path = ARTIFACT_DIR,
    horizon_days: int = HORIZON_DAYS,
    min_users: int = DEFAULT_MIN_USERS,
) -> dict[str, Any]:
    """Run all three gap families and report the worst gap per family.

    Each family is independent and degrades on its own: a missing forecast
    artifact costs the MAE table, not the whole audit. Returns a dict shaped for
    ``metrics.json`` under ``"fairness"``:

    ``rows``
        Every scored ``(dimension, group, metric)`` with its value, its relative
        gap, and whether that gap is outside the target. Sorted worst-gap-first so
        a reader sees the worst offender without sorting.
    ``by_family``
        The headline number per family -- the largest gap of each kind -- plus
        whether the family is inside the 15% target.
    ``excluded_groups``
        The groups dropped for being too small, with the user count that dropped
        them, so a reader can see what the table does *not* cover.
    """
    if group_frame is None or group_frame.empty:
        return {
            "status": "unavailable",
            "reason": "no demographic columns to group by",
            "target_relative_gap_pct": TARGET_RELATIVE_GAP_PCT,
            "rows": [],
            "by_family": {},
            "excluded_groups": [],
        }

    dimensions = [column for column in ("user_id", *DIMENSIONS) if column in group_frame.columns]
    groups = group_frame[dimensions].dropna(subset=["user_id"]).drop_duplicates("user_id")

    families: dict[str, Any] = {}
    rows: list[dict[str, Any]] = []
    excluded: list[dict[str, Any]] = []

    mae_rows, mae_excluded, mae_summary = _forecast_gaps(
        featured, daily, splits, groups, artifact_dir, horizon_days, min_users
    )
    rows.extend(mae_rows)
    excluded.extend(mae_excluded)
    families["forecast_mae"] = {
        "metrics": list(FLOW_MEASURES.values()),
        "reference": "best-served group in the same dimension (lower error is better)",
        "worst_relative_gap_pct": _worst(mae_rows, list(FLOW_MEASURES.values())),
        "target_met": _family_met(mae_rows, list(FLOW_MEASURES.values())),
        **mae_summary,
    }

    flag_rows, flag_excluded, flag_summary = _anomaly_gaps(
        transactions, anomaly_labels, splits, groups, artifact_dir, min_users
    )
    rows.extend(flag_rows)
    excluded.extend(flag_excluded)
    families["anomaly_flag_rate"] = {
        "metrics": ["anomaly_flag_rate_pct"],
        "reference": "cohort rate (parity, not accuracy)",
        "worst_relative_gap_pct": _worst(flag_rows, ["anomaly_flag_rate_pct"]),
        "target_met": _family_met(flag_rows, ["anomaly_flag_rate_pct"]),
        **flag_summary,
    }

    band_rows, band_excluded, band_summary = _band_gaps(
        user_rows, splits, groups, artifact_dir, min_users
    )
    rows.extend(band_rows)
    excluded.extend(band_excluded)
    families["consistency_bands"] = {
        "metrics": ["band_share_pct"],
        "reference": "cohort share (parity, not accuracy)",
        "worst_relative_gap_pct": _worst(band_rows, ["band_share_pct"]),
        "target_met": _family_met(band_rows, ["band_share_pct"]),
        **band_summary,
    }

    rows.sort(key=lambda row: -abs(float(row["relative_gap_pct"])))
    scored = [row for row in rows if not row.get("exceeds_target")]
    return {
        "target_relative_gap_pct": TARGET_RELATIVE_GAP_PCT,
        "users": _people_scored(splits),
        "min_users_per_group": int(min_users),
        "dimensions": list(DIMENSIONS),
        "n_rows": int(len(rows)),
        "n_exceeding_target": int(len(rows) - len(scored)),
        "n_beyond_chance": sum(1 for row in rows if row["exceeds_target"] and row["beyond_chance"]),
        "target_met": bool(rows and not [row for row in rows if row["exceeds_target"]]),
        "rows": rows,
        "by_family": families,
        "excluded_groups": _dedupe_exclusions(excluded),
        "caveats": [
            "All numbers come from the synthetic ledger, so this measures the "
            "pipeline's behaviour across groups, not a real population.",
            "beyond_chance compares a gap with the gaps the same people show when "
            "their group labels are shuffled; it does not change the verdict.",
            "persona / district / income_band are reporting slices only and are "
            "never model inputs.",
            "Groups below min_users_per_group are excluded and listed in "
            "excluded_groups rather than scored on too few users.",
        ],
    }


def _people_scored(splits: Optional[pd.DataFrame]) -> int:
    return 0 if splits is None or splits.empty else int(splits["split"].eq("test").sum())


def _dedupe_exclusions(items: Sequence[Mapping[str, Any]]) -> list[dict[str, Any]]:
    """One entry per group.

    Each family excludes independently (on cells for MAE, on rows for the two
    rates), so the same small district can be dropped three times. Reporting it
    three times would read as three separate findings; the smallest user count
    seen is the one that explains why it was dropped everywhere.
    """
    seen: dict[tuple[str, str], int] = {}
    for item in items:
        key = (str(item["dimension"]), str(item["group"]))
        users = int(item.get("users", 0))
        seen[key] = min(users, seen[key]) if key in seen else users
    return [
        {"dimension": dimension, "group": group, "users": users}
        for (dimension, group), users in sorted(seen.items())
    ]


def _worst(rows: Sequence[Mapping[str, Any]], metrics: Sequence[str]) -> Optional[float]:
    """Largest gap magnitude among the given metrics, or ``None`` if unscored."""
    gaps = [
        abs(float(row["relative_gap_pct"]))
        for row in rows
        if row["metric"] in metrics
    ]
    return round(max(gaps), 2) if gaps else None


def _family_met(rows: Sequence[Mapping[str, Any]], metrics: Sequence[str]) -> Optional[bool]:
    """``True``/``False`` when the family was scored, ``None`` when it was not.

    ``None`` rather than ``True``: an unmeasured family must never be reported as
    having passed its target, which is how a gap quietly passes review.
    """
    relevant = [row for row in rows if row["metric"] in metrics]
    if not relevant:
        return None
    return not any(bool(row.get("exceeds_target")) for row in relevant)
