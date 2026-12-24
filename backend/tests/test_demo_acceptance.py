"""GAP-01 acceptance: the flagship demo must be feasible in the served pipeline.

Runs the REAL served path for Rahim (30,000 taka over 6 months) against the
full deterministic dataset — the same numbers the demo story quotes:

1. the served plan is feasible (required 5,000/mo fits the surplus-buffer);
2. every served day's net is its inflow − outflow − fees;
3. every pressure day is balance-based (closing balance below the buffer);
4. ``as_of`` places the window over month-end days 28–31;
5. the model's level is set aside only if Rahim's own average was clearly
   closer on that past.

Needs the full generated dataset (``backend/data/shonchoy.db``): deterministic
seeds make it identical everywhere — local, CI (``backend-test`` generates it
before pytest), Render (build command), Docker (first-boot generation).
"""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from backend.app.services import forecast_service, plan_service
from backend.data import features as user_features
from backend.data import generator
from backend.ml import dataset as forecast_dataset
from backend.ml import forecast as forecast_model

NEEDS_DB = pytest.mark.skipif(
    not user_features.default_db_path().exists(),
    reason="needs the generated backend/data/shonchoy.db (CI builds it first)",
)


def _served_forecast(**kwargs):
    return forecast_service.build_forecast("rahim", horizon_days=14, **kwargs)


@NEEDS_DB
def test_rahim_plan_is_feasible() -> None:
    """The demo story: ৳30,000 in 6 months at ৳5,000/month fits."""
    plan = plan_service.build_plan("rahim", goal_bdt=30000, months=6)
    assert plan["required_monthly_bdt"] == pytest.approx(5000.0)
    assert plan["feasible"] is True
    assert plan["feasible_monthly_bdt"] >= 5000.0


@NEEDS_DB
def test_served_net_is_inflow_minus_outflow_minus_fees() -> None:
    """The card's net must never contradict its own flows, on any day."""
    payload = _served_forecast()
    for day in payload["days"]:
        left = day["predicted_inflow_bdt"] - day["predicted_outflow_bdt"] - day["predicted_fee_bdt"]
        assert day["predicted_net_bdt"] == pytest.approx(left, abs=0.05)
    assert payload["window_net"] == pytest.approx(
        payload["window_inflow"] - payload["window_outflow"] - payload["window_fees"], abs=1.0
    )


@NEEDS_DB
def test_pressure_days_are_balance_based() -> None:
    """A flagged day's closing balance is below the buffer — never a
    negative net against a healthy wallet (the 12/14 false-pressure bug)."""
    payload = _served_forecast()
    buffer_bdt = payload["safety_buffer_bdt"]
    by_date = {day["date"]: day for day in payload["days"]}
    for date in payload["pressure_days"]:
        assert by_date[date]["predicted_balance_bdt"] < buffer_bdt
        assert by_date[date]["is_pressure_day"] is True


@NEEDS_DB
def test_as_of_places_the_window_over_month_end() -> None:
    """Server-side window placement: the days-28–31 story must be showable."""
    payload = _served_forecast(as_of="2025-06-29")
    month_days = {int(day["date"].split("-")[2]) for day in payload["days"]}
    assert month_days & {28, 29, 30, 31}, f"window misses month-end: {sorted(month_days)}"
    assert payload["generated_from"] <= "2025-06-29"


@NEEDS_DB
def test_the_served_level_is_the_closer_one_on_rahims_own_past() -> None:
    """The model may only be set aside when the plain average was clearly closer."""
    transactions = user_features.load_transactions(user_features.default_db_path(), ["rahim"])
    daily = forecast_dataset.complete_calendar(
        forecast_dataset.daily_flows(transactions, generator.load_config())
    )
    checked = forecast_service._past_misses(
        forecast_dataset.add_history(daily), forecast_model.load()
    )
    assert checked is not None
    model_miss, average_miss, _ = checked
    clearly_closer = average_miss < forecast_service.OWN_AVERAGE_REQUIRED_RATIO * model_miss
    payload = _served_forecast()
    assert payload["net_source"] == ("anchor" if clearly_closer else "model")


@NEEDS_DB
def test_served_forecast_carries_bilingual_shap_drivers() -> None:
    """The card's "why": SHAP reasons from the real artifacts, in the
    requested language, bounded to the three reasons the UI renders."""
    bangla = _served_forecast(include_drivers=True, language="bn")["drivers"]
    assert 0 < len(bangla) <= 3
    for driver in bangla:
        assert driver["direction"] in {"increases", "decreases"}
        assert driver["impact_bdt"] > 0
        assert driver["detail"]
    assert "প্রায়" in bangla[0]["detail"]

    english = _served_forecast(include_drivers=True, language="en")["drivers"]
    assert 0 < len(english) <= 3
    assert "by about" in english[0]["detail"]
