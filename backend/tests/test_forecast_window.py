"""What a forecast may know, and what it does with it.

Hermetic on hand-made ledgers except where marked: the full dataset is only used
to pin the numbers the demo shows.
"""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from backend.app.services import forecast_service
from backend.data import features as user_features
from backend.ml import evaluate, intervals
from backend.rules import safe_to_spend

NEEDS_DB = pytest.mark.skipif(
    not user_features.default_db_path().exists(),
    reason="needs the generated backend/data/shonchoy.db (CI builds it first)",
)


def _daily(months: int, month_end_multiplier: float) -> pd.DataFrame:
    """One user spending 100 a day, more from the 28th on."""
    dates = pd.date_range("2025-01-01", periods=months, freq="MS")
    days = pd.date_range(dates[0], dates[-1] + pd.offsets.MonthEnd(0), freq="D")
    spend = np.where(days.day >= 28, 100.0 * month_end_multiplier, 100.0)
    return pd.DataFrame({"user_id": "u", "date": days, "outflow_bdt": spend})


@pytest.mark.parametrize(
    ("months", "multiplier", "expected"),
    [(4, 2.0, 1.5), (4, 1.0, None), (2, 2.0, None), (4, 9.0, evaluate.MONTH_END_MAX_LIFT)],
)
def test_month_end_lift_needs_a_repeated_pattern(months: int, multiplier: float, expected: float | None) -> None:
    assert evaluate.month_end_lift(_daily(months, multiplier)).get("u") == pytest.approx(expected)


def test_safe_to_spend_keeps_the_buffer_at_the_lowest_point() -> None:
    result = safe_to_spend.compute(
        [("2025-07-01", 5000.0), ("2025-07-02", 1800.0), ("2025-07-03", 9000.0)],
        opening_balance_bdt=6000.0, safety_buffer_bdt=500.0, basis="range", margin_bdt=300.0,
    )
    assert result.lowest_date == "2025-07-02"
    assert result.amount_bdt == pytest.approx(1000.0)


def test_safe_to_spend_never_counts_money_that_has_not_arrived() -> None:
    result = safe_to_spend.compute(
        [("2025-07-01", 9000.0)], opening_balance_bdt=2000.0, safety_buffer_bdt=500.0, basis="forecast"
    )
    assert result.amount_bdt == pytest.approx(1500.0)


def test_safe_to_spend_is_zero_not_negative_when_short() -> None:
    result = safe_to_spend.compute(
        [("2025-07-01", 100.0)], opening_balance_bdt=400.0, safety_buffer_bdt=900.0, basis="forecast"
    )
    assert result.amount_bdt == 0.0


def test_the_conformal_offset_covers_the_promised_share() -> None:
    """The offset is the finite-sample quantile: 90% of past misses sit at or below it."""
    scores = np.arange(1.0, 101.0)
    offset = intervals._conformal_offset(scores, tail=0.10)
    assert np.mean(scores <= offset) >= 0.90
    assert offset == 91.0


@NEEDS_DB
def test_a_past_forecast_does_not_see_later_transactions() -> None:
    """``as_of`` used to open from the newest balance on record."""
    ledger = user_features.load_transactions(user_features.default_db_path(), ["rahim"])
    known = ledger.loc[ledger["timestamp"].dt.date <= pd.Timestamp("2025-03-15").date()]
    expected = float(known.sort_values("timestamp", kind="stable")["balance_after"].iloc[-1])

    payload = forecast_service.build_forecast("rahim", horizon_days=14, as_of="2025-03-15")
    assert payload["opening_balance_bdt"] == pytest.approx(expected)
    assert payload["days"][0]["date"] == "2025-03-16"


@NEEDS_DB
def test_the_balance_line_adds_up_with_fees() -> None:
    payload = forecast_service.build_forecast("rahim", horizon_days=14)
    balance = payload["opening_balance_bdt"]
    assert sum(day["predicted_fee_bdt"] for day in payload["days"]) > 0
    for day in payload["days"]:
        balance += day["predicted_net_bdt"]
        assert day["predicted_net_bdt"] == pytest.approx(
            day["predicted_inflow_bdt"] - day["predicted_outflow_bdt"] - day["predicted_fee_bdt"], abs=0.05
        )
        assert day["predicted_balance_bdt"] == pytest.approx(balance, abs=0.2)


@NEEDS_DB
def test_the_range_contains_the_line_and_feeds_safe_to_spend() -> None:
    payload = forecast_service.build_forecast("rahim", horizon_days=14)
    for day in payload["days"]:
        assert day["balance_low_bdt"] <= day["predicted_balance_bdt"] <= day["balance_high_bdt"]
    safe = payload["safe_to_spend"]
    assert safe["basis"] == "range"
    assert safe["lowest_balance_bdt"] <= min(day["balance_low_bdt"] for day in payload["days"])
    assert payload["range"]["floor_held_pct"] > 80


@NEEDS_DB
def test_the_month_end_window_covers_the_last_days_of_a_month() -> None:
    payload = forecast_service.build_forecast("rahim", horizon_days=14, window="month_end")
    assert payload["days"][0]["date"] == "2025-06-28"


@NEEDS_DB
def test_missing_band_artifacts_fall_back_to_the_single_line(tmp_path) -> None:
    payload = forecast_service.build_forecast("rahim", horizon_days=14, artifact_dir=tmp_path)
    assert payload["days"][0]["balance_low_bdt"] is None
    assert payload["safe_to_spend"]["basis"] == "forecast"
    assert payload["range"] is None
