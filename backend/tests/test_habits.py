"""Fixed income cycles and weekly spending: found when real, ignored when not."""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from backend.ml import dataset, evaluate, habits, paydays

DAYS = pd.date_range("2025-01-01", periods=120, freq="D")


def _ledger(outflow: np.ndarray, inflow: np.ndarray | None = None) -> pd.DataFrame:
    frame = pd.DataFrame({column: 0.0 for column in dataset.FLOW_COLUMNS}, index=range(len(DAYS)))
    return frame.assign(
        user_id="u", date=DAYS, outflow_bdt=outflow, inflow_bdt=0.0 if inflow is None else inflow
    )


def _income(*days: int, amount: float = 9000.0) -> np.ndarray:
    income = np.zeros(len(DAYS))
    income[list(days)] = amount
    return income


def test_a_thirty_day_cycle_is_counted_when_it_falls_in_the_window() -> None:
    expected = habits.cycle_income(_income(5, 35, 65, 95), horizon_days=14)
    assert np.isnan(expected[:65]).all(), "two payments are not a cycle yet"
    assert expected[70] == 0.0, "the next payment is 25 days away"
    assert expected[85] * 14 == pytest.approx(9000.0)


def test_irregular_or_stopped_income_is_not_a_cycle() -> None:
    assert np.isnan(habits.cycle_income(_income(5, 30, 65, 95), 14)).all()
    stopped = habits.cycle_income(_income(5, 35, 65), 14)
    assert np.isfinite(stopped[98]) and np.isnan(stopped[99:]).all()


def test_a_cycle_reads_nothing_after_its_own_day() -> None:
    income = _income(5, 35, 65, 95)
    full = habits.cycle_income(income, 14)
    for today in (64, 80, 94, 110):
        np.testing.assert_equal(habits.cycle_income(income[: today + 1], 14)[-1], full[today])


def test_cycle_income_lands_on_the_day_it_is_due() -> None:
    dated = paydays.find_dated_income(_ledger(np.full(len(DAYS), 100.0), _income(24, 54, 84, 114)))
    weights = dated.weights("u", DAYS[-1], 28)
    assert weights is not None
    assert [day for day, weight in enumerate(weights, start=1) if weight] == [25]


def test_a_weekly_habit_is_kept_and_noise_is_not() -> None:
    weekday = DAYS.weekday.to_numpy()
    rng = np.random.default_rng(3)
    noise = rng.uniform(100.0, 300.0, len(DAYS))
    friday = np.where(weekday == 4, 1500.0, 0.0) + noise
    assert habits.weekly_spenders(_ledger(friday)) == {"u"}
    assert habits.weekly_spenders(_ledger(noise)) == frozenset()


def test_spending_without_a_habit_is_spread_evenly() -> None:
    daily = _ledger(np.random.default_rng(3).uniform(100.0, 300.0, len(DAYS)))
    dates = pd.DataFrame({"user_id": ["u"], "date": [DAYS[70]]})
    means = pd.DataFrame({"mean_inflow": [50.0], "mean_outflow": [200.0], "mean_fee": [0.0]})
    spread = evaluate.spread_predictions(dates, means, daily, 14)
    assert spread["predicted_outflow"].to_numpy() == pytest.approx(np.full(14, 200.0))
