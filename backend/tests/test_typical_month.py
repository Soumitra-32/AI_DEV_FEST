"""The monthly figure behind a savings plan, and the back-test that judges it."""

from __future__ import annotations

import pandas as pd
import pytest

from backend.ml import evaluate
from backend.rules import savings_solver, typical_month


def _daily(start: str, end: str, salaries: dict[str, float], daily_spend: float) -> pd.DataFrame:
    """One person paid on the 1st of each month, spending the same every day."""
    dates = pd.date_range(start, end, freq="D")
    frame = pd.DataFrame({"user_id": "u1", "date": dates, "outflow_bdt": daily_spend, "fee_bdt": 0.0})
    paid = dates.strftime("%Y-%m").map(lambda month: salaries.get(month, 30_000.0))
    frame["inflow_bdt"] = [amount if day == 1 else 0.0 for amount, day in zip(paid, dates.day, strict=True)]
    frame["net_bdt"] = frame["inflow_bdt"] - frame["outflow_bdt"]
    frame["is_shortfall_day"] = 0
    return frame


def test_one_freak_salary_does_not_change_the_answer() -> None:
    normal = typical_month.measure(_daily("2025-01-01", "2025-06-30", {}, 900))
    freak = typical_month.measure(_daily("2025-01-01", "2025-06-30", {"2025-04": 120_000.0}, 900))
    assert normal.months == freak.months == 6
    assert freak.surplus_bdt == pytest.approx(normal.surplus_bdt, abs=900)
    assert freak.surplus_bdt < 5_000


@pytest.mark.parametrize("last_day", ["2025-04-30", "2025-05-01", "2025-05-15"])
def test_payday_timing_does_not_change_the_answer(last_day: str) -> None:
    """A half-finished month holds a whole salary, so it must not count."""
    month = typical_month.measure(_daily("2025-01-01", last_day, {}, 900))
    assert month.months == 4
    assert month.surplus_bdt == pytest.approx(30_000 - 900 * 30.5)


def test_history_without_a_full_month_is_scaled_and_says_so() -> None:
    month = typical_month.measure(_daily("2025-01-10", "2025-01-19", {}, 500))
    assert month.months == 0
    assert month.outflow_bdt == pytest.approx(15_000)
    assert month.surplus_bdt == pytest.approx(-15_000)


def test_quiet_days_do_not_stop_a_month_from_counting() -> None:
    """The app fills days without payments and the back-test does not; both must agree."""
    filled = _daily("2025-01-01", "2025-06-30", {}, 900)
    quiet = filled["date"].dt.day.isin([5, 6, 7, 30])
    filled.loc[quiet, ["outflow_bdt", "net_bdt"]] = 0.0
    assert typical_month.measure(filled[~quiet]) == typical_month.measure(filled)
    assert typical_month.measure(filled[~quiet]).months == 6


def test_no_history_is_an_error() -> None:
    with pytest.raises(ValueError, match="at least one day"):
        typical_month.measure(_daily("2025-01-01", "2025-01-31", {}, 1).iloc[:0])


def test_backtest_counts_yes_answers_and_whether_they_held() -> None:
    """600 a day leaves about 12,000 of 30,000: every tested goal fits, in and after."""
    result = evaluate.goal_hit_rate_backtest(_daily("2025-01-01", "2025-06-30", {}, 600), ["u1"])
    assert result["status"] == "ok"
    # Two month ends (March, April) and three goal sizes.
    assert result["plans"] == result["reachable"] == 6
    assert result["ai"] == {"recommended": 6, "hits": 6, "hit_rate_pct": 100.0}
    assert sum(row["plans"] for row in result["by_goal"]) == 6


def test_backtest_is_not_fooled_by_a_freak_salary() -> None:
    """The case behind the old 0-of-5 result: the average month says yes, the planner no."""
    daily = _daily("2025-01-01", "2025-06-30", {"2025-02": 120_000.0}, 980)
    result = evaluate.goal_hit_rate_backtest(daily, ["u1"])
    assert result["reachable"] == 0
    assert result["ai"] == {"recommended": 0, "hits": 0, "hit_rate_pct": None}
    assert result["naive"]["recommended"] == 6
    assert result["naive"]["hits"] == 0
    assert result["improvement_pct_points"] is None


def test_backtest_runs_the_planner_the_app_serves(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[typical_month.TypicalMonth] = []
    real = savings_solver.solve_for_month

    def spy(goal_bdt: float, months: int, month: typical_month.TypicalMonth) -> savings_solver.SavingsPlan:
        calls.append(month)
        return real(goal_bdt, months, month)

    monkeypatch.setattr(savings_solver, "solve_for_month", spy)
    evaluate.goal_hit_rate_backtest(_daily("2025-01-01", "2025-06-30", {}, 600), ["u1"])
    assert [month.months for month in calls] == [3, 3, 3, 4, 4, 4], "a plan may only see earlier months"


def test_backtest_needs_enough_months() -> None:
    result = evaluate.goal_hit_rate_backtest(_daily("2025-01-01", "2025-04-30", {}, 600), ["u1"])
    assert result["status"] == "unavailable"
