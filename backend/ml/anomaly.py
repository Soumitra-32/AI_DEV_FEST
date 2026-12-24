"""Unusual-payment detector: how rare is this payment for this person?

A fixed "amount > X" rule (:mod:`backend.ml.baselines`) treats everybody alike.
This model asks three questions instead, each answered from the payer's own
**earlier** payments:

* **size** - how far above the top of their usual range *for the same kind of payment*?
* **repeat** - how soon after an identical payment (same kind, channel, amount)?
* **hour** - how rarely do they pay at this hour?

Each answer becomes a *rarity*: the share of ordinary training payments that were
at least that extreme, on a -log10 scale (2.0 = one in a hundred). A payment is as
unusual as its rarest signal, so the reason shown to the user is the signal that
raised the flag, not a guess made afterwards.

This replaced an isolation forest. Trees cut every feature at random, so a payment
odd in one way only was diluted by the ways in which it was ordinary; and the
forest compared a cash-out with the average of all spending, mobile top-ups
included. On the validation users the change took precision from 26% to over 80%.

Fitting reads no labels: it only counts how common each value is among the
``train`` users. Labels pick the operating cut on ``val`` and score ``test``.

Every entry point returns ``None`` or ``{}`` rather than raising when the artifact
is missing, so the API can fall back to the rule instead of returning a 500.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Mapping, Optional

import numpy as np
import pandas as pd
from sklearn.metrics import (
    average_precision_score,
    precision_recall_fscore_support,
    roc_auc_score,
)

from . import baselines

ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"
MODEL_FILE = "anomaly_model.json"
MODEL_NAME = "payment_rarity"

#: Columns carried alongside the features so a caller can line a score up with
#: the row it came from (the IDs are never model inputs).
CONTEXT_COLUMNS = ["transaction_id", "user_id", "timestamp", "amount_bdt", "channel", "category"]

#: What the model reads, one row per transaction (see :func:`build_features`).
FEATURE_COLUMNS = ["size_ratio", "top_ratio", "repeat_gap_minutes", "hour", "past_at_hour", "past_payments"]

#: Payments of one kind share a scale, so their history is pooled. Everyday
#: spending is split over food, transport and the like by chance; judging each
#: alone wastes most of the history. Anything not named here is everyday spending.
KINDS: dict[str, str] = {
    **dict.fromkeys(("wage", "sales", "salary", "remittance", "gig_payout"), "income"),
    "cash_out": "cash_out",
    "mobile_topup": "mobile_topup",
    "utilities": "bills",
}
EVERYDAY = "everyday"

#: The top of someone's usual range. Against the middle, their own ordinary
#: large days crowded out the unusual ones (validation: 48% of large payments
#: caught against the middle, 55% against the top).
TOP_QUANTILE = 0.9

#: The three signals, in the order the scores are stacked.
SIGNALS = ("size", "repeat", "hour")

#: Fewer earlier payments of a kind than this say nothing about the usual amount.
MIN_PAST_PAYMENTS = 3

#: ``size_ratio`` when the usual amount is unknown: "about the usual size".
NEUTRAL_RATIO = 1.0

#: A gap this long (30 days) means "no identical payment recently".
MAX_GAP_MINUTES = 30 * 24 * 60.0

#: How many payments' worth of belief the population's hours get before a
#: person's own hours outweigh them, so a night worker stops being flagged.
HOUR_PRIOR_PAYMENTS = 50.0

#: Points kept on each rarity curve, spaced evenly in log share.
CURVE_POINTS = 121

#: Expected share of unusual payments, used only when no labels can pick the cut.
DEFAULT_FLAG_RATE = 0.02

#: No cut that flags more than this share of validation rows is eligible.
MAX_FLAG_RATE = 0.20

#: F1 balances false alarms against misses; ties go to the stricter cut.
THRESHOLD_OBJECTIVE = "f1"


@dataclass(frozen=True)
class AnomalyScores:
    """Per-row scores plus where they came from."""

    #: ``anomaly_score`` (higher = odder), ``is_anomaly`` and ``driver``: one of
    #: :data:`SIGNALS`, or ``fixed_limit`` for the rule
    frame: pd.DataFrame
    source: str  # "model" | "rule"
    threshold: Optional[float] = None


def payment_kind(category: pd.Series) -> pd.Series:
    """Which history a payment is compared with (:data:`KINDS`)."""
    return category.astype(str).map(KINDS).fillna(EVERYDAY)


def build_features(transactions: pd.DataFrame) -> pd.DataFrame:
    """The payer's own context for every transaction, from strictly earlier rows.

    Rows come back sorted by user and time, with :data:`CONTEXT_COLUMNS` beside
    :data:`FEATURE_COLUMNS`. Callers must pass the **whole** history and slice the
    window afterwards: the usual amount depends on how much history there is.
    """
    if transactions is None or transactions.empty:
        return pd.DataFrame(columns=FEATURE_COLUMNS)
    frame = transactions.copy()
    frame["timestamp"] = pd.to_datetime(frame["timestamp"])
    frame = frame.sort_values(
        ["user_id", "timestamp", "transaction_id"], kind="stable"
    ).reset_index(drop=True)
    amount = frame["amount_bdt"].astype(float)

    kind = payment_kind(frame["category"])
    past = amount.groupby([frame["user_id"], kind], sort=False)

    def against(quantile: float) -> pd.Series:
        level = past.transform(
            lambda paid: paid.shift(1).expanding(MIN_PAST_PAYMENTS).quantile(quantile)
        )
        return (amount / level.where(level.gt(0))).fillna(NEUTRAL_RATIO).astype(float)

    identical = frame.groupby(["user_id", "category", "channel", "amount_bdt"], sort=False)["timestamp"]
    gap = (frame["timestamp"] - identical.shift(1)).dt.total_seconds() / 60.0

    hour = frame["timestamp"].dt.hour
    context = [column for column in CONTEXT_COLUMNS if column in frame.columns]
    return frame[context].assign(
        size_ratio=against(0.5),
        top_ratio=against(TOP_QUANTILE),
        repeat_gap_minutes=gap.fillna(MAX_GAP_MINUTES).clip(0.0, MAX_GAP_MINUTES),
        hour=hour.astype(float),
        past_at_hour=frame.groupby([frame["user_id"], hour], sort=False).cumcount().astype(float),
        past_payments=frame.groupby("user_id", sort=False).cumcount().astype(float),
    )


# ---------------------------------------------------------------------------
# rarity curves
# ---------------------------------------------------------------------------
def _fit_curve(values: np.ndarray) -> dict[str, list[float]]:
    """How rare it is to reach each value: ``-log10(share of rows >= value)``."""
    ordered = np.sort(np.asarray(values, dtype=float))
    count = len(ordered)
    shares = np.logspace(0.0, -np.log10(count + 1), CURVE_POINTS)
    knots = np.unique(np.quantile(ordered, 1.0 - shares, method="higher"))
    reached = count - np.searchsorted(ordered, knots, side="left")
    rarity = -np.log10((reached + 1) / (count + 1))
    return {"value": knots.tolist(), "rarity": rarity.tolist()}


def _rarity(curve: Mapping[str, Any], values: np.ndarray) -> np.ndarray:
    return np.interp(values, curve["value"], curve["rarity"])


def _hour_habit(features: pd.DataFrame, hour_share: np.ndarray) -> np.ndarray:
    """Expected share of this person's payments at this hour, own past first."""
    population = hour_share[features["hour"].to_numpy(dtype=int)]
    own = features["past_at_hour"].to_numpy(dtype=float)
    total = features["past_payments"].to_numpy(dtype=float)
    return (own + HOUR_PRIOR_PAYMENTS * population) / (total + HOUR_PRIOR_PAYMENTS)


def _signal_scores(model: Mapping[str, Any], features: pd.DataFrame) -> np.ndarray:
    """Rarity per signal, ``(rows, len(SIGNALS))``."""
    ratio = np.log(np.maximum(features["top_ratio"].to_numpy(dtype=float), 1e-6))
    kind = payment_kind(features["category"]).to_numpy()
    size = _rarity(model["size"]["all"], ratio)
    for name, curve in model["size"]["by_kind"].items():
        rows = kind == name
        size[rows] = _rarity(curve, ratio[rows])
    # An amount inside the usual range is never "too large", however rare the ratio.
    size[ratio <= 0.0] = 0.0
    repeat = _rarity(model["repeat"], -features["repeat_gap_minutes"].to_numpy(dtype=float))
    habit = _hour_habit(features, np.asarray(model["hour_share"], dtype=float))
    return np.stack([size, repeat, _rarity(model["hour"], -habit)], axis=1)


def _fit(rows: pd.DataFrame) -> dict[str, Any]:
    ratio = np.log(rows["top_ratio"].clip(lower=1e-6).to_numpy(dtype=float))
    kind = payment_kind(rows["category"]).to_numpy()
    counts = np.bincount(rows["hour"].to_numpy(dtype=int), minlength=24).astype(float)
    hour_share = (counts + 1.0) / (counts.sum() + 24.0)
    return {
        "size": {
            "all": _fit_curve(ratio),
            "by_kind": {
                str(name): _fit_curve(ratio[kind == name]) for name in np.unique(kind)
            },
        },
        "repeat": _fit_curve(-rows["repeat_gap_minutes"].to_numpy(dtype=float)),
        "hour_share": hour_share.tolist(),
        "hour": _fit_curve(-_hour_habit(rows, hour_share)),
    }


# ---------------------------------------------------------------------------
# operating cut
# ---------------------------------------------------------------------------
def select_threshold(
    truth: np.ndarray, score: np.ndarray, max_flag_rate: float = MAX_FLAG_RATE
) -> Optional[float]:
    """The cut with the best F1, or ``None`` when the split cannot decide.

    Every distinct score is a candidate. Ties go to the higher cut (fewer false
    alarms), and no cut may flag more than ``max_flag_rate`` of the rows.
    """
    truth = np.asarray(truth).astype(int)
    score = np.asarray(score, dtype=float)
    if truth.size == 0 or truth.min() == truth.max():
        return None
    order = np.argsort(-score, kind="stable")
    ordered = score[order]
    hits = np.cumsum(truth[order])
    flagged = np.arange(1, truth.size + 1)
    # A cut is only real where the next score differs: tied rows are flagged together.
    usable = np.append(ordered[1:] != ordered[:-1], True) & (flagged <= max_flag_rate * truth.size)
    if not usable.any():
        return None
    f1 = np.where(usable, 2.0 * hits / (flagged + truth.sum()), -1.0)
    return float(ordered[int(np.argmax(f1))])


def _slice_split(features: pd.DataFrame, splits: Optional[pd.DataFrame], name: str) -> pd.DataFrame:
    """Rows belonging to one split (by user). No split -> the whole frame."""
    if splits is None:
        return features
    wanted = set(splits.loc[splits["split"].eq(name), "user_id"])
    return features.loc[features["user_id"].isin(wanted)]


def _expected_flag_rate(cfg: Optional[Mapping[str, Any]]) -> float:
    try:
        return float((cfg or {})["anomalies"]["rate"])
    except (KeyError, TypeError, ValueError):
        return DEFAULT_FLAG_RATE


def train(
    features: pd.DataFrame,
    splits: Optional[pd.DataFrame] = None,
    cfg: Optional[Mapping[str, Any]] = None,
    artifact_dir: str | Path = ARTIFACT_DIR,
    anomaly_labels: Optional[pd.DataFrame] = None,
) -> dict[str, Any]:
    """Fit the rarity curves on ``train`` users and write the artifact.

    ``anomaly_labels`` is read on the ``val`` split only, to choose the cut. With
    no usable labels the cut is the score that flags the expected share of the
    training rows.
    """
    if features is None or features.empty:
        raise ValueError("no features to train the anomaly model on")
    train_rows = _slice_split(features, splits, "train")
    if train_rows.empty:
        raise ValueError("no train users in the split")
    model = _fit(train_rows)

    threshold: Optional[float] = None
    validation: dict[str, Any] = {}
    if splits is not None and anomaly_labels is not None and not anomaly_labels.empty:
        val_rows = _slice_split(features, splits, "val")
        truth = val_rows["transaction_id"].isin(set(anomaly_labels["transaction_id"])).to_numpy().astype(int)
        if truth.size:
            score = _signal_scores(model, val_rows).max(axis=1)
            threshold = select_threshold(truth, score)
            if threshold is not None:
                flags = (score >= threshold).astype(int)
                validation = {
                    "n_rows": int(truth.size),
                    "n_anomalies": int(truth.sum()),
                    "flag_rate_pct": round(float(flags.mean()) * 100.0, 3),
                    **_scores_metrics(truth, flags, score),
                }
    source = "selected_on_val_f1"
    if threshold is None:
        source = "expected_flag_rate"
        train_score = _signal_scores(model, train_rows).max(axis=1)
        threshold = float(np.quantile(train_score, 1.0 - _expected_flag_rate(cfg)))

    artifact = {
        "model_name": MODEL_NAME,
        "features": list(FEATURE_COLUMNS),
        "n_train_transactions": int(len(train_rows)),
        "threshold": threshold,
        "threshold_source": source,
        "threshold_objective": THRESHOLD_OBJECTIVE,
        "threshold_validation": validation,
        **model,
    }
    directory = Path(artifact_dir)
    directory.mkdir(parents=True, exist_ok=True)
    (directory / MODEL_FILE).write_text(json.dumps(artifact, indent=1), encoding="utf-8")
    return artifact


def load(artifact_dir: str | Path = ARTIFACT_DIR) -> Optional[dict[str, Any]]:
    """The fitted model, or ``None`` when it is missing, unreadable or outdated."""
    path = Path(artifact_dir) / MODEL_FILE
    try:
        model = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return model if isinstance(model, dict) and model.get("features") == FEATURE_COLUMNS else None


def predict(features: pd.DataFrame, artifact_dir: str | Path = ARTIFACT_DIR) -> Optional[AnomalyScores]:
    """Score rows from :func:`build_features`, or ``None`` without an artifact."""
    if features is None or features.empty:
        return None
    model = load(artifact_dir)
    if model is None:
        return None
    signals = _signal_scores(model, features)
    score = signals.max(axis=1)
    threshold = float(model["threshold"])
    frame = pd.DataFrame(
        {
            "anomaly_score": score,
            "is_anomaly": score >= threshold,
            "driver": np.asarray(SIGNALS)[signals.argmax(axis=1)],
        },
        index=features.index,
    )
    return AnomalyScores(frame=frame, source="model", threshold=threshold)


def rule_scores(
    transactions: pd.DataFrame,
    multiplier: float = baselines.DEFAULT_THRESHOLD_MULTIPLIER,
) -> AnomalyScores:
    """The fixed-threshold baseline as :class:`AnomalyScores` (the fallback path).

    Used when no artifact is present: the API still answers and the provenance
    ``source`` says ``rule``.
    """
    frame = pd.DataFrame(
        {
            "anomaly_score": baselines.fixed_threshold_scores(transactions, multiplier=multiplier),
            "is_anomaly": baselines.fixed_threshold_flags(transactions, multiplier=multiplier),
            "driver": "fixed_limit",
        },
        index=transactions.index,
    )
    threshold = baselines.fixed_threshold_magnitude(transactions, multiplier)
    return AnomalyScores(frame=frame, source="rule", threshold=threshold)


# ---------------------------------------------------------------------------
# evaluation
# ---------------------------------------------------------------------------
def _scores_metrics(truth: np.ndarray, flags: np.ndarray, score: np.ndarray) -> dict[str, Any]:
    """Precision/recall/F1 at the operating point, plus PR-AUC and ranking AUC.

    PR-AUC is reported because at a 3% positive rate ROC-AUC flatters a
    rare-event detector; the two have to be read together.
    """
    precision, recall, f1, _ = precision_recall_fscore_support(
        truth, flags, average="binary", zero_division=0
    )
    both_classes = truth.min() != truth.max()
    negatives = int((truth == 0).sum())
    false_alarms = int(((flags == 1) & (truth == 0)).sum())
    return {
        "precision": round(float(precision) * 100.0, 2),
        "recall": round(float(recall) * 100.0, 2),
        "f1": round(float(f1) * 100.0, 2),
        "auc": round(float(roc_auc_score(truth, score)), 4) if both_classes else None,
        "pr_auc": round(float(average_precision_score(truth, score)), 4) if both_classes else None,
        "false_positive_rate": round(false_alarms / negatives, 5) if negatives else None,
    }


def _gain_pct(model: Mapping[str, Any], baseline: Mapping[str, Any], key: str) -> Optional[float]:
    value, base = model.get(key), baseline.get(key)
    if value is None or not base:
        return None
    return round((float(value) - float(base)) / float(base) * 100.0, 2)


def evaluate(
    features: pd.DataFrame,
    transactions: pd.DataFrame,
    anomaly_labels: pd.DataFrame,
    splits: Optional[pd.DataFrame] = None,
    artifact_dir: str | Path = ARTIFACT_DIR,
    threshold_multiplier: float = baselines.DEFAULT_THRESHOLD_MULTIPLIER,
) -> dict[str, Any]:
    """Score the model against the fixed-threshold rule on the held-out users.

    Truth comes from ``anomaly_labels`` (injected rows only). ``payments_only``
    repeats the scores without income rows, which is what the spending screen
    lists. ``without_hour_signal`` shows how much rests on odd hours: in this
    synthetic data nobody ordinary pays between midnight and 5am, so that signal
    is easier here than it would be on real wallets.
    """
    if features is None or features.empty:
        raise ValueError("no features to evaluate the anomaly model on")
    test = _slice_split(features, splits, "test")
    if test.empty:
        raise ValueError("no test users in the split; refusing to report train metrics as held-out")
    if anomaly_labels is None or anomaly_labels.empty:
        raise ValueError("no anomaly labels to evaluate against")
    kind = test["transaction_id"].map(
        dict(zip(anomaly_labels["transaction_id"], anomaly_labels["anomaly_type"]))
    )
    truth = kind.notna().to_numpy().astype(int)
    if int(truth.sum()) == 0:
        raise ValueError("no labelled anomalies in the evaluated rows")
    scores = predict(test, artifact_dir)
    model = load(artifact_dir)
    if scores is None or model is None:
        raise ValueError("no anomaly artifact; run backend/scripts/train_all.py first")

    # Same rows, same order: the rule is scored on the raw ledger, so align by id.
    ledger = transactions.set_index("transaction_id").loc[test["transaction_id"]].reset_index()
    rule_flags = baselines.fixed_threshold_flags(ledger, multiplier=threshold_multiplier).to_numpy()
    rule_score = baselines.fixed_threshold_scores(ledger, multiplier=threshold_multiplier).to_numpy()
    flags = scores.frame["is_anomaly"].to_numpy()
    score = scores.frame["anomaly_score"].to_numpy()

    def _side(flagged: np.ndarray, ranked: np.ndarray, rows: np.ndarray) -> dict[str, Any]:
        return _scores_metrics(truth[rows], flagged[rows].astype(int), ranked[rows])

    everything = np.ones(len(test), dtype=bool)
    payments = ledger["type"].ne("income").to_numpy() if "type" in ledger.columns else everything
    model_metrics = _side(flags, score, everything)
    rule_metrics = _side(rule_flags, rule_score, everything)
    no_hour = _signal_scores(model, test)[:, [SIGNALS.index("size"), SIGNALS.index("repeat")]].max(axis=1)

    by_type = {}
    for name in sorted(kind.dropna().unique()):
        rows = kind.eq(name).to_numpy()
        by_type[str(name)] = {
            "count": int(rows.sum()),
            "model_recall": round(float(flags[rows].mean()) * 100.0, 2),
            "baseline_recall": round(float(rule_flags[rows].mean()) * 100.0, 2),
        }
    return {
        "model_name": MODEL_NAME,
        "baseline_name": baselines.ANOMALY_BASELINE_NAME,
        "n_test_transactions": int(len(test)),
        "n_anomalies": int(truth.sum()),
        "by_type": by_type,
        "threshold": scores.threshold,
        "threshold_source": model.get("threshold_source"),
        "threshold_objective": THRESHOLD_OBJECTIVE,
        "model": model_metrics,
        "baseline": {
            **rule_metrics,
            "threshold_bdt": round(baselines.fixed_threshold_magnitude(ledger, threshold_multiplier), 2),
        },
        "payments_only": {
            "model": _side(flags, score, payments),
            "baseline": _side(rule_flags, rule_score, payments),
        },
        "without_hour_signal": _side(no_hour >= scores.threshold, no_hour, everything),
        "improvement_recall_pct": _gain_pct(model_metrics, rule_metrics, "recall"),
        "improvement_f1_pct": _gain_pct(model_metrics, rule_metrics, "f1"),
        "improvement_auc_pct": _gain_pct(model_metrics, rule_metrics, "auc"),
    }
