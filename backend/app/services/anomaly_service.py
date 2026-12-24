"""Spending Companion service (Phase 5): model scores + the fee switch.

Shapes two already-tested pieces into the frozen ``/anomalies`` contract:

* :mod:`backend.ml.anomaly` ranks each recent payment by how unusual it is *for
  this user*. When no forest has been trained the fixed-threshold rule answers
  instead — never a 500, but never silently either: the fallback is logged as a
  warning and the ``provenance.assumption`` text changes to describe the rule
  that actually ran (``provenance.source`` is ``"rule"``);
* :mod:`backend.rules.fee_switch` computes what the cash-out channel cost and what
  the same money would cost by app transfer.

The route stays thin: no arithmetic and no model loading live in the router, so a
slow or missing artifact degrades the answer instead of failing the request.
"""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

import pandas as pd

from backend.data import features as user_features
from backend.data import generator
from backend.genai import phrases
from backend.ml import anomaly as ml_anomaly
from backend.rules import fee_switch

logger = logging.getLogger("shonchoy.anomaly_service")

DEFAULT_WINDOW_DAYS = 30
DEFAULT_LIMIT = 20

#: How far above the user's own average an amount has to sit before the card
#: calls it large.
LARGE_RATIO = 3.0

#: Repeats below this are ordinary small change, not an attempt to stay under the cap.
SPLITTING_FLOOR_BDT = 1500.0

#: A merchant payment this size (and far above the user's norm) deserves a look.
LARGE_MERCHANT_BDT = 5000.0


def _reason_code(row: pd.Series, timestamp: str | pd.Timestamp) -> tuple[str, dict[str, float | str]]:
    """Which rule explains this row, and the numbers its sentence quotes.

    The order mirrors the injected anomaly families (repeat, odd hour, large
    amount), after the two patterns the Payment and Settlement Systems Act, 2024
    asks acquirers to monitor (1 Oct 2026 Bangladesh Bank Bangla QR circular):
    splitting just under the incentive cap, and cash taken out through a merchant.
    """
    rapid = float(row.get("is_rapid_repeat", 0.0))
    ratio = float(row.get("amount_over_user_mean", 0.0))
    amount = float(row.get("amount_bdt", 0.0))
    clock = pd.Timestamp(timestamp).strftime("%H:%M")
    cap = fee_switch.BANGLADESH_BANK_INCENTIVE_CAP_BDT

    if rapid and SPLITTING_FLOOR_BDT <= amount <= cap:
        return "possible_splitting", {"amount_bdt": amount, "cap_bdt": cap}
    if (
        str(row.get("channel", "")) in ("merchant_payment", "bangla_qr")
        and amount >= LARGE_MERCHANT_BDT
        and ratio >= LARGE_RATIO
    ):
        return "large_merchant_payment", {"amount_bdt": amount, "ratio": round(ratio, 2)}
    if rapid and ratio >= 1.0:
        return "rapid_repeat", {"minutes": float(ml_anomaly.RAPID_REPEAT_MINUTES)}
    if float(row.get("is_off_hours", 0.0)):
        return "off_hours", {"clock": clock}
    if ratio >= LARGE_RATIO or float(row.get("amount_zscore", 0.0)) >= 3.0:
        return "large_amount", {"ratio": round(ratio, 2)}
    return "unusual_timing", {"clock": clock}


def _item(row: pd.Series) -> dict[str, Any]:
    """One ``AnomalyItem`` payload (the router validates it against the schema)."""
    channel = str(row["channel"])
    amount = float(row["amount_bdt"])
    code, params = _reason_code(row, row["timestamp"])
    switch_to: str | None = None
    if channel == "cash_out":
        # Small purchases fit under the Bangla QR incentive cap; larger sums are
        # person-to-person money, which moves free by app transfer.
        small = amount <= fee_switch.BANGLADESH_BANK_INCENTIVE_CAP_BDT
        switch_to = "bangla_qr" if small else fee_switch.DEFAULT_ALTERNATIVE
    return {
        "transaction_id": str(row["transaction_id"]),
        "timestamp": pd.Timestamp(row["timestamp"]).isoformat(),
        "amount_bdt": round(amount, 2),
        "channel": fee_switch.channel_label(channel),
        "channel_key": channel,
        "category": str(row.get("category", "")),
        # ``anomaly_type`` is the ground-truth label, which the serving path never
        # reads; it stays None here rather than dressing a model score as truth.
        "anomaly_type": None,
        "score": round(float(row["anomaly_score"]), 4),
        "reason": phrases.anomaly_reason(code, params, "en"),
        "reason_bn": phrases.anomaly_reason(code, params, "bn"),
        "reason_code": code,
        "reason_params": params,
        "suggested_action": "switch" if switch_to else "do_nothing",
        "suggested_channel": fee_switch.channel_label(switch_to) if switch_to else None,
        "suggested_channel_key": switch_to,
    }


def _rank(window: pd.DataFrame, features: pd.DataFrame, directory: str | Path) -> ml_anomaly.AnomalyScores:
    """Score the window with the trained forest, degrading to the rule loudly.

    The rule fallback is deliberate — a missing artifact must not 500 the card —
    but it must not be *silent*: the rule is a single absolute taka cutoff, so
    ranking by it is a materially different (and much blunter) claim than ranking
    by per-user behaviour. The warning is the operator's signal that the trained
    artifact is missing from the deployment, and :func:`_provenance` tells the
    user which engine answered.
    """
    scores = ml_anomaly.predict(features, directory)
    if scores is not None:
        return scores
    logger.warning(
        "no IsolationForest artifact in %s; ranking %d transactions with the "
        "fixed-threshold rule instead. Run `make train`.",
        directory,
        len(window),
    )
    return ml_anomaly.rule_scores(window)


def _provenance(scores: ml_anomaly.AnomalyScores, flagged: int, reviewed: int, days: int) -> dict[str, Any]:
    """The Prediction / Assumption / Explanation block, truthful about the source.

    The assumption text has to match the engine: claiming "not a fixed taka
    amount" while the fixed-threshold rule is what actually ran would be the
    worst kind of wrong, because it would describe a method the numbers did not
    come from.
    """
    if scores.source == "model":
        assumption = (
            "Unusual means far from your own recent pattern — the amount, the hour, "
            "and the gap since your previous payment — not a fixed taka amount. "
            "The fee figures use the simulated rate card."
        )
    else:
        assumption = (
            "The trained model is not available, so this uses a simple fallback: "
            "a payment is called unusual when it is several times the average "
            "payment of all users together. That misses anything small in taka "
            "but large for you, and also flags routine big payments from heavy "
            "spenders. The fee figures use the simulated rate card."
        )
    return {
        "prediction": (
            f"{flagged} of your {reviewed} payments in the last {days} days look unusual "
            "against your own history."
            if flagged
            else f"No payment of your last {days} days stands out against your own history."
        ),
        "assumption": assumption,
        "source": scores.source,
        "code": "flagged" if flagged else "none_flagged",
        "params": {"flagged": flagged, "reviewed": reviewed, "window_days": days},
    }


def build_anomalies(
    user_id: str,
    window_days: int = DEFAULT_WINDOW_DAYS,
    limit: int = DEFAULT_LIMIT,
    db_path: str | Path | None = None,
    artifact_dir: str | Path | None = None,
) -> dict[str, Any]:
    """Rank the caller's recent payments and price the cash-out habit.

    Returns a plain dict whose keys line up with ``schemas.AnomalyResponse`` (plus
    ``flagged_count``/``source`` for the explanation layer). Raises ``KeyError``
    when the user has no transactions, which the router turns into a 404.
    """
    cfg = generator.load_config()
    path = Path(db_path) if db_path is not None else user_features.default_db_path()
    transactions = user_features.load_transactions(path, [user_id])
    if transactions.empty:
        raise KeyError(f"no transactions for user {user_id}")

    days = max(int(window_days), 1)
    cutoff = transactions["timestamp"].max() - pd.Timedelta(days=days)

    # C4 (ML audit): features are built from the user's **whole** history and the
    # window is sliced *afterwards*. The per-user reference inside
    # ``build_features`` is a function of how much history exists, so building
    # features from the 30-day window alone produced a different distribution
    # than the model was fitted on (measured: amount_zscore drifted +0.18 and
    # is_rapid_repeat roughly doubled, and the flag decisions disagreed with the
    # evaluation path). Training and serving must build features the same way.
    all_features = ml_anomaly.build_features(transactions)
    window_ids = set(
        transactions.loc[transactions["timestamp"].ge(cutoff), "transaction_id"]
    )
    window = transactions.loc[transactions["timestamp"].ge(cutoff)].reset_index(drop=True)
    window_features = all_features.loc[
        all_features["transaction_id"].isin(window_ids)
    ].reset_index(drop=True)

    directory = artifact_dir if artifact_dir is not None else ml_anomaly.ARTIFACT_DIR
    scores = _rank(window, window_features, directory)

    ranked = window.join(window_features[ml_anomaly.FEATURE_COLUMNS])
    ranked["anomaly_score"] = scores.frame["anomaly_score"].to_numpy()
    ranked["is_anomaly"] = scores.frame["is_anomaly"].to_numpy()
    ranked = ranked.sort_values("anomaly_score", ascending=False, kind="stable").reset_index(drop=True)

    # Only money going out can be an unusual *payment*: a large wage is good news,
    # not something to cut back on. And only flagged rows are shown, because the
    # least typical of thirty ordinary payments is still an ordinary payment.
    payments = ranked.loc[ranked["type"].ne("income")]
    flagged_rows = payments.loc[payments["is_anomaly"].fillna(False).astype(bool)]
    items = [_item(row) for _, row in flagged_rows.head(max(int(limit), 1)).iterrows()]
    flagged = int(len(flagged_rows))

    switch = fee_switch.suggest(window, cfg, window_days=days)
    fee_payload = switch.as_dict() if switch.worth_suggesting else None

    if fee_payload is not None:
        explanation = (
            f"{switch.cash_out_count} cash-out(s) cost {switch.fee_paid_bdt:,.0f} taka in the "
            f"window; switching to {switch.alternative_channel} would cost "
            f"{switch.alternative_fee_bdt:,.0f}, a potential saving of "
            f"{switch.potential_saving_bdt:,.0f} taka."
        )
    else:
        explanation = "No cash-out fee stands out in this window, so there is nothing to switch."
    if not flagged:
        explanation = "Nothing in this window stands out against your own recent pattern. " + explanation

    provenance = _provenance(scores, flagged, len(payments), days)
    provenance["explanation"] = explanation

    return {
        "user_id": user_id,
        "window_days": days,
        "items": items,
        "fee_switch": fee_payload,
        "flagged_count": flagged,
        "reviewed_count": int(len(payments)),
        "source": scores.source,
        "provenance": provenance,
    }


