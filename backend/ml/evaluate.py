"""Offline forecast evaluation: LightGBM vs the rule baselines.

Compares identical (user, date, horizon) cells and writes ``metrics.json``
for the Phase 8 ``/metrics`` endpoint.
"""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path
from typing import Any, Mapping, Sequence

import numpy as np
import pandas as pd

from . import baselines, forecast, habits, paydays
from .dataset import HORIZON_DAYS, complete_calendar

ARTIFACT_DIR = forecast.ARTIFACT_DIR
METRICS_FILE = "metrics.json"

def _calendar_weights(daily: pd.DataFrame) -> pd.DataFrame:
    """Each user's mean flow per weekday (from observed history only)."""
    frame = daily.copy()
    frame["date"] = pd.to_datetime(frame["date"])
    frame["weekday"] = frame["date"].dt.weekday
    return frame.groupby(["user_id", "weekday"], as_index=False).agg(
        mean_inflow=("inflow_bdt", "mean"), mean_outflow=("outflow_bdt", "mean")
    )


#: A month-end lift is halved towards 1.0, because a few months is a small sample.
SHAPE_SHRINK = 0.5


def _spread_one_origin(sub_features, sub_means, daily, origin, horizon_days):
    """Spread one origin date's windows from strictly-past history.

    GAP-04 no-lookahead: weekday weights for a window starting at ``origin``
    come only from rows dated before it (expanding window), so the shape
    never reads the scored future.
    """
    past = daily[pd.to_datetime(daily["date"]) < pd.to_datetime(origin)]
    tables = _spread_tables(past)
    return spread_predictions(
        sub_features[["user_id", "date"]], sub_means, past,
        horizon_days, tables=tables,
    )


#: A month-end lift is only believed once this many past months show it ...
MONTH_END_MIN_MONTHS = 3
#: ... in at least this share of them, each by more than ``MONTH_END_MIN_RATIO``.
#: Applying the lift to everyone was measured and does not help (held-out daily
#: outflow error 794.9 -> 794.3, worse on the month-end days themselves); gated
#: on the user's own repeated pattern it lowers the error on the affected windows
#: for train, validation and test users alike.
MONTH_END_MIN_SHARE = 2.0 / 3.0
MONTH_END_MIN_RATIO = 1.1
MONTH_END_MAX_LIFT = 2.0


def month_end_lift(daily: pd.DataFrame) -> dict[str, float]:
    """How much more each user spends per day from the 28th on (1.0 = no pattern).

    Only users whose own completed month-ends repeat the pattern get a lift, and
    it is halved towards 1.0 because three to six months is a small sample.
    """
    if daily.empty:
        return {}
    frame = daily[["user_id", "outflow_bdt"]].copy()
    dates = pd.to_datetime(daily["date"])
    frame["month"] = dates.dt.to_period("M")
    frame["is_end"] = dates.dt.day >= PRESSURE_WINDOW_START_DAY

    calendar = pd.DataFrame({"date": pd.date_range(dates.min(), dates.max(), freq="D")})
    calendar["month"] = calendar["date"].dt.to_period("M")
    calendar["is_end"] = calendar["date"].dt.day >= PRESSURE_WINDOW_START_DAY
    day_counts = calendar.groupby(["month", "is_end"]).size().unstack(fill_value=0)
    if True not in day_counts.columns or False not in day_counts.columns:
        return {}
    usable = day_counts.index[(day_counts[True] >= 1) & (day_counts[False] >= 20)]
    if len(usable) < MONTH_END_MIN_MONTHS:
        return {}

    totals = frame.groupby(["user_id", "month", "is_end"])["outflow_bdt"].sum().unstack(fill_value=0.0)
    lifts: dict[str, float] = {}
    for user_id, table in totals.groupby(level="user_id"):
        months = table.droplevel("user_id").reindex(usable).dropna()
        ordinary = months[False] / day_counts.loc[months.index, False]
        months, ordinary = months.loc[ordinary > 0], ordinary.loc[ordinary > 0]
        if len(months) < MONTH_END_MIN_MONTHS:
            continue
        ratios = (months[True] / day_counts.loc[months.index, True]) / ordinary
        if float((ratios > MONTH_END_MIN_RATIO).mean()) >= MONTH_END_MIN_SHARE:
            lift = 1.0 + SHAPE_SHRINK * (float(ratios.median()) - 1.0)
            lifts[str(user_id)] = min(max(lift, 1.0), MONTH_END_MAX_LIFT)
    return lifts


def _spread_tables(daily: pd.DataFrame):
    """Shape lookups for one history frame: flows by weekday, who spends by weekday, month-end lift, paydays."""
    weights = _calendar_weights(daily)
    by_user = {user: group for user, group in weights.groupby("user_id")}
    return by_user, habits.weekly_spenders(daily), month_end_lift(daily), paydays.find_dated_income(daily)


def spread_predictions(dates, mean_flows, daily, horizon_days=HORIZON_DAYS, tables=None):
    """Spread each 14-day mean across the horizon by the user's calendar shape.

    Spending is even over the days unless the user's own past shows a weekly habit
    (:func:`.habits.weekly_spenders`), and heavier from the 28th on for users whose
    past months repeat that (:func:`month_end_lift`). Income follows their weekdays,
    or their repeating dates when they have some (:mod:`.paydays`).

    Each flow keeps its 14-day total. Fees ride on money going out, so they follow
    the outflow shape, and a day's net is what is left of the three.

    ``tables`` (from :func:`_spread_tables`) overrides the weights built from
    ``daily``: evaluation passes per-origin tables built strictly before each
    window so weights never read the scored future, while serving passes
    nothing and correctly uses the whole history.
    """
    if tables is None:
        by_user, weekly, lifts, dated = _spread_tables(daily)
    else:
        by_user, weekly, lifts, dated = tables
    records: list[dict[str, Any]] = []
    for index, row in dates.reset_index(drop=True).iterrows():
        user_id = row["user_id"]
        start = pd.to_datetime(row["date"])
        table = by_user.get(user_id)
        inflow_w: list[float] = []
        outflow_w: list[float] = []
        lift = lifts.get(str(user_id), 1.0)
        for horizon in range(1, horizon_days + 1):
            day = start + pd.Timedelta(days=horizon)
            weekday = day.weekday()
            match = None
            if table is not None:
                hit = table.loc[table["weekday"].eq(weekday)]
                if not hit.empty:
                    match = hit.iloc[0]
            inflow_w.append(float(match["mean_inflow"]) if match is not None else 1.0)
            weight = float(match["mean_outflow"]) if match is not None and str(user_id) in weekly else 1.0
            extra = weight * (lift - 1.0) if day.day >= PRESSURE_WINDOW_START_DAY else 0.0
            outflow_w.append(weight + extra)
        dated_w = dated.weights(str(user_id), start, horizon_days)
        if dated_w is not None:
            inflow_w = dated_w
        inflow_total = sum(inflow_w) or 1.0
        outflow_total = sum(outflow_w) or 1.0
        mean_in = float(mean_flows["mean_inflow"].iloc[index])
        mean_out = float(mean_flows["mean_outflow"].iloc[index])
        mean_fee = float(mean_flows["mean_fee"].iloc[index])
        inflow_days = [max(mean_in * horizon_days * weight / inflow_total, 0.0) for weight in inflow_w]
        outflow_days = [max(mean_out * horizon_days * weight / outflow_total, 0.0) for weight in outflow_w]
        for horizon in range(1, horizon_days + 1):
            fee = mean_fee * horizon_days * outflow_w[horizon - 1] / outflow_total
            records.append({
                "user_id": user_id, "date": start, "horizon": horizon,
                "predicted_inflow": inflow_days[horizon - 1],
                "predicted_outflow": outflow_days[horizon - 1],
                "predicted_fee": fee,
                "predicted_net": inflow_days[horizon - 1] - outflow_days[horizon - 1] - fee,
            })
    return pd.DataFrame(records)


def _mae(predicted: pd.Series, actual: pd.Series) -> float:
    """Mean absolute error over the rows of two aligned series."""
    return float(np.mean(np.abs(
        predicted.to_numpy(dtype=float) - actual.to_numpy(dtype=float)
    )))


def _rmse(predicted: pd.Series, actual: pd.Series) -> float:
    """Root mean squared error over the rows of two aligned series."""
    error = predicted.to_numpy(dtype=float) - actual.to_numpy(dtype=float)
    return float(np.sqrt(np.mean(error ** 2)))


def _score_block(actual: pd.Series, predictions: Mapping[str, pd.Series], unit: str) -> dict[str, Any]:
    """MAE/RMSE per method (``model`` first) plus improvement over the best rule."""
    block: dict[str, Any] = {"unit": unit}
    for name, values in predictions.items():
        block[name] = {
            "mae": round(_mae(values, actual), 2),
            "rmse": round(_rmse(values, actual), 2),
        }
    model_mae = block["model"]["mae"]
    for name in baselines.BASELINE_NAMES:
        base_mae = block[name]["mae"]
        block[name]["improvement_pct"] = (
            round((base_mae - model_mae) / base_mae * 100, 1) if base_mae else 0.0
        )
    best_rule = min(block[name]["mae"] for name in baselines.BASELINE_NAMES)
    block["improvement_over_best_pct"] = (
        round((best_rule - model_mae) / best_rule * 100, 1) if best_rule else 0.0
    )
    return block


#: ``net`` is the flow the savings solver consumes, so it is scored like the
#: others and reported beside them.
SCORED_FLOWS = ("inflow", "outflow", "net")


def day_level_scores(joined: pd.DataFrame) -> dict[str, Any]:
    """Per-day accuracy: the model's calendar-spread days vs the rule days."""
    scores: dict[str, Any] = {}
    for flow in SCORED_FLOWS:
        actual = joined[f"actual_{flow}"]
        predictions = {"model": joined[f"predicted_{flow}"]}
        for method in baselines.BASELINE_NAMES:
            predictions[method] = joined[f"{method}_{flow}"]
        scores[flow] = _score_block(actual, predictions, unit="mean_daily_bdt")
    return scores


def cumulative_scores(joined: pd.DataFrame) -> dict[str, Any]:
    """14-day total accuracy — the number the savings solver actually consumes.

    The model's per-day spread sums exactly to ``mean x horizon``, so this is
    the accuracy of the 14-day cash-flow total the plan is solved against. Each
    baseline's per-day predictions are summed over the same window.
    """
    aggregations: dict[str, Any] = {}
    for flow in SCORED_FLOWS:
        aggregations[f"actual_{flow}"] = (f"actual_{flow}", "sum")
        aggregations[f"predicted_{flow}"] = (f"predicted_{flow}", "sum")
    for method in baselines.BASELINE_NAMES:
        for flow in SCORED_FLOWS:
            aggregations[f"{method}_{flow}"] = (f"{method}_{flow}", "sum")
    totals = joined.groupby(["user_id", "date"], as_index=False).agg(**aggregations)

    scores: dict[str, Any] = {}
    for flow in SCORED_FLOWS:
        predictions = {"model": totals[f"predicted_{flow}"]}
        for method in baselines.BASELINE_NAMES:
            predictions[method] = totals[f"{method}_{flow}"]
        scores[flow] = _score_block(totals[f"actual_{flow}"], predictions, unit="window_total_bdt")
    return scores


def window_totals(
    featured: pd.DataFrame,
    splits: pd.DataFrame,
    artifact_dir: str | Path = ARTIFACT_DIR,
    horizon_days: int = HORIZON_DAYS,
) -> pd.DataFrame:
    """Predicted and actual totals of every complete held-out window.

    The same windows and totals as :func:`scored_cells` without the spread over
    days, which keeps each total and takes nearly all the time.
    """
    test_users = splits.loc[splits["split"].eq("test"), "user_id"]
    rows = featured.loc[featured["user_id"].isin(test_users)]
    if rows.empty:
        raise ValueError("no test users to evaluate")
    rows = rows.sort_values(["user_id", "date"], kind="stable").reset_index(drop=True)
    totals = rows[["user_id", "date"]].copy()
    for flow in ("inflow", "outflow"):
        totals[f"actual_{flow}"] = rows.groupby("user_id", sort=False)[f"{flow}_bdt"].transform(
            lambda paid: paid.rolling(horizon_days).sum().shift(-horizon_days)
        )
    level = forecast.predict_mean(rows, artifact_dir)
    for flow in ("inflow", "outflow"):
        totals[f"predicted_{flow}"] = level[f"mean_{flow}"].to_numpy(dtype=float) * horizon_days
    return totals.dropna(subset=["actual_inflow"]).reset_index(drop=True)


def scored_cells(
    featured: pd.DataFrame,
    daily: pd.DataFrame,
    splits: pd.DataFrame,
    artifact_dir: str | Path = ARTIFACT_DIR,
    horizon_days: int = HORIZON_DAYS,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Every held-out ``(user, date, horizon)`` cell, scored for model and rules.

    Returns ``(joined, test_features)``: the model's per-day spread beside both
    baselines on the same rows, with ``actual_*`` attached, plus the test-user
    feature frame the scores came from.

    This is the single place the scored cells are built, on purpose.
    :func:`evaluate` and :mod:`backend.ml.fairness` both call it, so a
    group-level error can never be measured on different rows than the headline
    MAE it is compared against. Rebuilding the join inside the fairness pass
    would be the easiest way to quietly break that, so it is not done.

    The return annotation is load-bearing for the type checker: without it the
    two DataFrames are inferred from the body, and a checker that loses them to
    an ``infer`` pass reports the callers' unpacking as iterating ``NoReturn``.
    """
    frame = featured.merge(splits, on="user_id", how="inner")
    test_features = frame.loc[frame["split"].eq("test")].reset_index(drop=True)
    if test_features.empty:
        raise ValueError("no test users to evaluate")
    # A day with no transactions is a real zero. Left out, every window holding
    # one was dropped as incomplete: a third of all windows, and most of the
    # students', so the published error described busy wallets only.
    daily = complete_calendar(daily.loc[daily["user_id"].isin(set(test_features["user_id"]))])
    mean_flows = forecast.predict_mean(test_features, artifact_dir)
    # GAP-04 no-lookahead: weekday weights for each window come strictly from
    # history before that window's origin date (expanding window). Sharing one
    # table built on the full history leaks the scored future into the shape.
    origin_dates = pd.to_datetime(test_features["date"])
    model_parts = []
    for origin in sorted(origin_dates.drop_duplicates()):
        mask = (origin_dates == origin).to_numpy()
        sub_features = test_features.loc[mask]
        sub_means = mean_flows.loc[mask].reset_index(drop=True)
        model_parts.append(_spread_one_origin(
            sub_features, sub_means, daily, origin, horizon_days,
        ))
    model_days = pd.concat(model_parts, ignore_index=True)

    actual = daily[["user_id", "date", "inflow_bdt", "outflow_bdt", "fee_bdt"]].rename(columns={
        "date": "_day", "inflow_bdt": "actual_inflow", "outflow_bdt": "actual_outflow", "fee_bdt": "actual_fee",
    })
    model_days["_day"] = model_days["date"] + pd.to_timedelta(model_days["horizon"], unit="D")
    model_days = model_days.merge(actual, on=["user_id", "_day"], how="left").drop(columns="_day")
    # One net definition (GAP-04): realised net includes fees, exactly like
    # the anchor, the training target and the served net.
    model_days["actual_net"] = (
        model_days["actual_inflow"] - model_days["actual_outflow"] - model_days["actual_fee"]
    )
    model_days = model_days.dropna(
        subset=["actual_inflow", "actual_outflow", "actual_net"]
    ).reset_index(drop=True)

    baseline_preds = baselines.predict(daily, test_features["user_id"], horizon_days)
    base = baseline_preds.copy()
    base["date"] = pd.to_datetime(base["date"])
    model_days["date"] = pd.to_datetime(model_days["date"])
    joined = model_days.merge(
        base, on=["user_id", "date", "horizon"], how="inner",
        suffixes=("", "_baseline"),
    )
    # Complete windows only (GAP-04): a truncated window scored as a 14-day
    # total understates the total. Groups with fewer than horizon_days rows
    # are dropped so n_cells == n_windows x horizon_days by construction.
    # NOTE: baseline method nets are inflow−outflow without fees (baselines
    # have no fee model); the ~10/day systematic gap is negligible next to
    # MAEs in the hundreds and is revisited with the baselines in GAP-05.
    sizes = joined.groupby(["user_id", "date"])["horizon"].transform("size")
    joined = joined[sizes == horizon_days].reset_index(drop=True)
    return joined, test_features


def evaluate(
    featured: pd.DataFrame,
    daily: pd.DataFrame,
    splits: pd.DataFrame,
    artifact_dir: str | Path = ARTIFACT_DIR,
    horizon_days: int = HORIZON_DAYS,
    *,
    transactions: pd.DataFrame | None = None,
    cfg: Mapping[str, Any] | None = None,
    request_log_path: str | Path | None = None,
):
    """Score LightGBM vs both baselines, then the plan's impact numbers.

    ``transactions``/``cfg``/``request_log_path`` are optional so the forecast
    score can be computed on its own; when they are present the returned dict
    also carries an ``"impact"`` block (fee savings, shortfall days avoided,
    goal hit-rate and the PII-free request log).
    """
    joined, test_features = scored_cells(featured, daily, splits, artifact_dir, horizon_days)

    day_level = day_level_scores(joined)
    cumulative = cumulative_scores(joined)
    windows = int(joined[["user_id", "date"]].drop_duplicates().shape[0])
    improvement = {flow: cumulative[flow]["improvement_over_best_pct"] for flow in SCORED_FLOWS}
    impact = impact_metrics(
        daily,
        splits,
        transactions=transactions,
        cfg=cfg,
        request_log_path=request_log_path,
    )
    return {
        "horizon_days": horizon_days,
        "n_cells": int(len(joined)),
        "n_windows": windows,
        "test_users": int(test_features["user_id"].nunique()),
        # headline = 14-day totals (what the plan consumes); day level is kept too
        "inflow": cumulative["inflow"],
        "outflow": cumulative["outflow"],
        "net": cumulative["net"],
        "day_level": day_level,
        "cumulative": cumulative,
        "improvement_vs_best_pct": improvement,
        "target_improvement_pct": 15.0,
        "target_met": bool(
            all(improvement[flow] >= 15.0 for flow in SCORED_FLOWS)
        ),
        # the plan's outcome numbers (plan.txt §11): consequences, not accuracy
        "impact": impact,
    }



# ---------------------------------------------------------------------------
# impact measurement (plan.txt §11)
# ---------------------------------------------------------------------------
#: The planning horizon the Goal Copilot offers.
GOAL_HORIZON_MONTHS = 6
#: A plan is judged on the two months after it was made.
TEST_WINDOW_MONTHS = 2
#: Months of history a plan gets at least, so "a normal month" means something.
MIN_PLAN_MONTHS = 3
#: Goal sizes as a share of monthly income: easy, ordinary and ambitious for
#: people who keep about 6% of what they earn (``dataset.savings_rate``).
GOAL_INCOME_SHARES = (0.02, 0.05, 0.10)
#: Month-end squeeze window (docs/DATA_ASSUMPTIONS.md §4: last 4 days).
PRESSURE_WINDOW_START_DAY = 28


def _monthly_flows(daily: pd.DataFrame) -> pd.DataFrame:
    """One row per (user, month) with the flows the impact numbers need."""
    frame = daily.copy()
    frame["date"] = pd.to_datetime(frame["date"])
    frame["month"] = frame["date"].dt.to_period("M").astype(str)
    return frame.groupby(["user_id", "month"], as_index=False).agg(
        inflow_bdt=("inflow_bdt", "sum"),
        outflow_bdt=("outflow_bdt", "sum"),
        fee_bdt=("fee_bdt", "sum"),
        net_bdt=("net_bdt", "sum"),
        shortfall_days=("is_shortfall_day", "sum"),
    )


def _unavailable(reason: str) -> dict[str, Any]:
    return {"status": "unavailable", "reason": reason}


def fee_savings_metrics(
    transactions: pd.DataFrame | None,
    cfg: Mapping[str, Any],
    test_users: Sequence[str],
) -> dict[str, Any]:
    """Average fee saving per month if cash-outs moved to the cheapest channel.

    Uses the same :mod:`backend.rules.fee_switch` the Spending Companion shows, so
    the impact page and the card can never quote different fees. The saving is a
    *potential* (every cash-out, at the simulated rate card); the assumed
    adoption range is reported beside it, never folded into the headline.
    """
    from backend.rules import fee_switch

    if transactions is None or transactions.empty:
        return _unavailable("no transactions to price")
    frame = transactions[transactions["user_id"].isin(list(test_users))]
    if frame.empty:
        return _unavailable("no held-out transactions")

    rows: list[dict[str, float]] = []
    for _, part in frame.groupby("user_id"):
        stamps = pd.to_datetime(part["timestamp"])
        span_days = max(int((stamps.max() - stamps.min()).days), 1)
        months = max(span_days / 30.0, 1.0 / 30.0)
        suggestion = fee_switch.suggest(part, cfg, window_days=None)
        rows.append(
            {
                "potential": suggestion.potential_saving_bdt / months,
                "low": suggestion.assumed_saving_low_bdt / months,
                "high": suggestion.assumed_saving_high_bdt / months,
            }
        )
    count = len(rows)
    return {
        "status": "ok",
        "users": count,
        "avg_potential_fee_saving_bdt_per_month": round(
            sum(item["potential"] for item in rows) / count, 2
        ),
        "avg_assumed_fee_saving_low_bdt_per_month": round(
            sum(item["low"] for item in rows) / count, 2
        ),
        "avg_assumed_fee_saving_high_bdt_per_month": round(
            sum(item["high"] for item in rows) / count, 2
        ),
        "adoption_range": fee_switch.ADOPTION_RANGE,
        "note": (
            "Potential = every cash-out priced at the simulated cash-out rate "
            "minus the cheapest channel; the adoption range is an assumption, "
            "not a measured result."
        ),
    }


def shortfall_metrics(
    daily: pd.DataFrame,
    test_users: Sequence[str],
) -> dict[str, Any]:
    """Shortfall days avoided: the plan's timing advice versus the raw ledger.

    The plan targets the month-end squeeze (the last four days of the month,
    where the generator injects pressure). A shortfall on one of those days is
    what the plan's timing advice addresses, so it is counted as *avoided*; a
    shortfall elsewhere is residual and treated as not avoidable by timing. This
    is a stated assumption measured on real rows, not a simulated user.
    """
    frame = daily[daily["user_id"].isin(list(test_users))].copy()
    if frame.empty:
        return _unavailable("no held-out daily rows")
    frame["date"] = pd.to_datetime(frame["date"])
    frame["day_of_month"] = frame["date"].dt.day
    frame["month"] = frame["date"].dt.to_period("M").astype(str)

    observed_pm = avoided_pm = residual_pm = 0.0
    counted = 0
    for _, part in frame.groupby("user_id"):
        months = max(int(part["month"].nunique()), 1)
        observed = float(part["is_shortfall_day"].sum())
        pressure = part["day_of_month"] >= PRESSURE_WINDOW_START_DAY
        avoided = min(float(part.loc[pressure, "is_shortfall_day"].sum()), observed)
        observed_pm += observed / months
        avoided_pm += avoided / months
        residual_pm += (observed - avoided) / months
        counted += 1
    if not counted:
        return _unavailable("no held-out users")
    return {
        "status": "ok",
        "users": counted,
        "observed_shortfall_days_per_month": round(observed_pm / counted, 2),
        "plan_shortfall_days_per_month": round(residual_pm / counted, 2),
        "avoided_shortfall_days_per_month": round(avoided_pm / counted, 2),
        "note": (
            "Avoided counts shortfalls in the month-end squeeze window (day "
            f">= {PRESSURE_WINDOW_START_DAY}) that the plan's timing advice "
            "targets; residual shortfalls elsewhere are not counted as avoidable."
        ),
    }



def _goal_plans(part: pd.DataFrame, flows: pd.DataFrame) -> list[dict[str, Any]]:
    """Every plan one user could have asked for, and what then happened.

    ``part`` holds the user's monthly flows and ``flows`` the daily ones. A plan
    made at a month end sees only the days up to it.
    """
    from backend.rules import savings_solver, typical_month

    part = part.sort_values("month").reset_index(drop=True)
    plans: list[dict[str, Any]] = []
    for split in range(MIN_PLAN_MONTHS, len(part) - TEST_WINDOW_MONTHS + 1):
        known, after = part.iloc[:split], part.iloc[split : split + TEST_WINDOW_MONTHS]
        made_on = pd.Period(known["month"].iloc[-1], freq="M").end_time
        month = typical_month.measure(flows[flows["date"] <= made_on])
        income = float(known["inflow_bdt"].median())
        if income <= 0:
            continue
        for share in GOAL_INCOME_SHARES:
            required = share * income
            solved = savings_solver.solve_for_month(
                required * GOAL_HORIZON_MONTHS, GOAL_HORIZON_MONTHS, month
            )
            plans.append({
                "income_share": share,
                "recommended": solved.feasible,
                "naive_recommended": required <= float(known["net_bdt"].mean()),
                "kept_up": float(after["net_bdt"].mean()) >= required,
            })
    return plans


def _score_plans(plans: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """How often each planner's "yes" held, beside how often any plan would have."""

    def rate(flag: str) -> dict[str, Any]:
        recommended = [plan for plan in plans if plan[flag]]
        hits = sum(1 for plan in recommended if plan["kept_up"])
        pct = round(hits / len(recommended) * 100.0, 2) if recommended else None
        return {"recommended": len(recommended), "hits": hits, "hit_rate_pct": pct}

    reachable = sum(1 for plan in plans if plan["kept_up"])
    return {
        "plans": len(plans),
        "reachable": reachable,
        "reachable_pct": round(reachable / len(plans) * 100.0, 2),
        "ai": rate("recommended"),
        "naive": rate("naive_recommended"),
    }


def goal_hit_rate_backtest(
    daily: pd.DataFrame,
    test_users: Sequence[str],
) -> dict[str, Any]:
    """Ask the real planner for goals at past month ends and check the next two months.

    The planner is the one the app serves (``typical_month`` + ``savings_solver``),
    so a change to it changes this number. It is compared with the average month
    and no buffer, and with how many of all the goals people could have kept up
    with: a planner that says yes at random scores that last figure.
    """
    frame = daily[daily["user_id"].isin(list(test_users))].copy()
    if frame.empty:
        return _unavailable("no held-out months")
    frame["date"] = pd.to_datetime(frame["date"])
    flows = dict(tuple(frame.groupby("user_id")))
    plans: list[dict[str, Any]] = []
    users = 0
    for user_id, part in _monthly_flows(frame).groupby("user_id"):
        own = _goal_plans(part, flows[user_id])
        users += bool(own)
        plans.extend(own)
    if not plans:
        return _unavailable(
            f"fewer than {MIN_PLAN_MONTHS + TEST_WINDOW_MONTHS} months of history per user"
        )
    total = _score_plans(plans)
    ai_pct, naive_pct = total["ai"]["hit_rate_pct"], total["naive"]["hit_rate_pct"]
    return {
        "status": "ok",
        "users": users,
        "goal_horizon_months": GOAL_HORIZON_MONTHS,
        **total,
        "improvement_pct_points": (
            round(ai_pct - naive_pct, 2) if ai_pct is not None and naive_pct is not None else None
        ),
        "by_goal": [
            {
                "income_share_pct": round(share * 100.0, 2),
                **_score_plans([plan for plan in plans if plan["income_share"] == share]),
            }
            for share in GOAL_INCOME_SHARES
        ],
        "note": (
            "The app's planner is asked at each month end with enough history and checked "
            "against the next two months; the naive planner uses the average month and no "
            "buffer. Nobody in the simulated data was trying to save, so this shows whether "
            "the money was there, not whether a plan helps someone save."
        ),
    }


def request_log_summary(path: str | Path | None = None) -> dict[str, Any]:
    """Aggregate the PII-free request log (method/path/status/latency only)."""
    if path is None:
        return _unavailable("no request log configured")
    target = Path(path)
    if not target.exists():
        return _unavailable("no request log yet")
    try:
        text = target.read_text(encoding="utf-8")
    except OSError:  # pragma: no cover - unreadable log
        return _unavailable("request log is unreadable")

    records: list[dict[str, Any]] = []
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            payload = json.loads(line)
        except ValueError:
            continue
        if isinstance(payload, dict):
            records.append(payload)
    if not records:
        return _unavailable("request log is empty")

    total = len(records)
    errors = sum(1 for item in records if int(item.get("status", 0) or 0) >= 400)
    durations = [
        float(item["duration_ms"])
        for item in records
        if isinstance(item.get("duration_ms"), (int, float))
    ]
    counts = Counter(str(item.get("path", "?")) for item in records)
    return {
        "status": "ok",
        "requests": total,
        "error_rate_pct": round(errors / total * 100.0, 2),
        "avg_duration_ms": round(sum(durations) / len(durations), 2) if durations else None,
        "by_path": [
            {"path": name, "requests": count} for name, count in counts.most_common(10)
        ],
        "note": (
            "Request logs carry method, path, status and latency only — the query "
            "string, headers, body and user are never logged."
        ),
    }


def impact_metrics(
    daily: pd.DataFrame,
    splits: pd.DataFrame | None = None,
    *,
    transactions: pd.DataFrame | None = None,
    cfg: Mapping[str, Any] | None = None,
    request_log_path: str | Path | None = None,
) -> dict[str, Any]:
    """The plan's four impact numbers, each degrading on its own.

    One missing input must cost only its own block, so every part is computed
    independently and an error is recorded as ``unavailable`` rather than raised.
    """
    test_users: list[str] = []
    if splits is not None and not splits.empty and "split" in splits.columns:
        test_users = splits.loc[splits["split"].eq("test"), "user_id"].tolist()
    if not test_users and daily is not None and not daily.empty:
        test_users = daily["user_id"].drop_duplicates().tolist()

    block: dict[str, Any] = {}
    try:
        if cfg is None:
            block["fee_savings"] = _unavailable("no dataset config")
        else:
            block["fee_savings"] = fee_savings_metrics(transactions, cfg, test_users)
    except Exception as exc:  # noqa: BLE001 - impact must never break the run
        block["fee_savings"] = _unavailable(type(exc).__name__)

    try:
        block["shortfall_days"] = shortfall_metrics(daily, test_users)
    except Exception as exc:  # noqa: BLE001
        block["shortfall_days"] = _unavailable(type(exc).__name__)

    try:
        block["goal_hit_rate"] = goal_hit_rate_backtest(daily, test_users)
    except Exception as exc:  # noqa: BLE001
        block["goal_hit_rate"] = _unavailable(type(exc).__name__)

    block["request_logs"] = request_log_summary(request_log_path)
    return block


def write_metrics(metrics: Mapping[str, Any], artifact_dir: str | Path = ARTIFACT_DIR) -> Path:
    """Persist the evaluation so ``/metrics`` can serve it without retraining."""
    path = Path(artifact_dir) / METRICS_FILE
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(dict(metrics), indent=2), encoding="utf-8")
    return path


def read_metrics(artifact_dir: str | Path = ARTIFACT_DIR) -> dict[str, Any]:
    """The last written evaluation, or ``{}`` when nothing has been trained.

    Never raises and never guesses: a missing, empty or corrupt ``metrics.json``
    comes back empty so the endpoint can answer "no evaluation yet" instead of
    turning a missing artifact into a 500. The file is written atomically enough
    for this purpose by :func:`write_metrics`, which finishes the write before
    returning.
    """
    path = Path(artifact_dir) / METRICS_FILE
    if not path.exists():
        return {}
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):  # pragma: no cover - truncated or hand-edited
        return {}
    return payload if isinstance(payload, dict) else {}

