"""Payday timing and the inputs that let the forecast see a payday coming."""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from backend.ml import dataset, evaluate, forecast, paydays


def _daily(user: str, income: np.ndarray, days: pd.DatetimeIndex) -> pd.DataFrame:
    """One user earning ``income`` and spending 500 a day."""
    return pd.DataFrame({
        "user_id": user, "date": days, "inflow_bdt": income, "outflow_bdt": 500.0, "fee_bdt": 0.0,
        "net_bdt": income - 500.0, "tx_count": 1.0, "cash_out_bdt": 0.0, "cash_out_count": 0.0,
        "shortfall_events": 0.0, "is_shortfall_day": 0.0, "balance_end_bdt": 10000.0,
    })


@pytest.fixture(scope="module")
def daily() -> pd.DataFrame:
    """A salary on the 1st, and a rider paid every Saturday, up to 20 June."""
    days = pd.date_range("2025-01-01", "2025-06-20", freq="D")
    return pd.concat([
        _daily("salaried", np.where(days.day == 1, 30000.0, 0.0), days),
        _daily("rider", np.where(days.weekday == 5, 5000.0, 0.0), days),
    ], ignore_index=True)


def test_only_users_paid_on_repeating_dates_get_a_date_pattern(daily: pd.DataFrame) -> None:
    dated = paydays.find_dated_income(daily)
    assert set(dated.by_user) == {"salaried"}
    weights = dated.weights("salaried", pd.Timestamp("2025-06-20"), 14)
    assert weights is not None
    assert int(np.argmax(weights)) == 10  # 1 July is the 11th day after 20 June
    assert np.count_nonzero(weights) == 1
    assert dated.weights("rider", pd.Timestamp("2025-06-20"), 14) is None


def test_no_pattern_is_claimed_without_an_earlier_month(daily: pd.DataFrame) -> None:
    short = daily.loc[daily["date"] < "2025-02-10"]
    assert not paydays.find_dated_income(short).by_user
    assert not paydays.find_dated_income(daily.iloc[0:0]).by_user


def test_a_window_without_a_payday_falls_back_to_the_weekday_shape(daily: pd.DataFrame) -> None:
    dated = paydays.find_dated_income(daily)
    assert dated.weights("salaried", pd.Timestamp("2025-06-02"), 14) is None


def test_the_spread_puts_the_salary_on_its_day_and_keeps_both_totals(daily: pd.DataFrame) -> None:
    start = pd.Timestamp("2025-06-20")
    means = pd.DataFrame({"mean_inflow": [2100.0], "mean_outflow": [500.0], "mean_fee": [0.0]})
    spread = evaluate.spread_predictions(
        pd.DataFrame({"user_id": ["salaried"], "date": [start]}), means,
        daily.loc[daily["user_id"].eq("salaried")],
    )
    assert spread["predicted_inflow"].iloc[10] == pytest.approx(2100.0 * 14)
    assert spread["predicted_inflow"].sum() == pytest.approx(2100.0 * 14)
    assert spread["predicted_net"].sum() == pytest.approx(1600.0 * 14)
    # every day but payday loses money, which is what makes the tight days visible
    assert (spread["predicted_net"].drop(index=10) < 0).all()


def test_the_outlook_reads_the_same_dates_last_month(daily: pd.DataFrame) -> None:
    rows = dataset.add_history(daily).set_index(["user_id", "date"])
    payday_ahead = rows.loc[("salaried", pd.Timestamp("2025-05-25"))]
    assert payday_ahead["same_dates_last_month_inflow"] == pytest.approx(30000.0 / 14)
    assert payday_ahead["month_start_next_14"] == 1
    assert payday_ahead["days_since_income"] == 24
    assert rows.loc[("salaried", pd.Timestamp("2025-05-05"))]["same_dates_last_month_inflow"] == 0.0
    # January has no month before it: unknown, not zero
    assert np.isnan(rows.loc[("salaried", pd.Timestamp("2025-01-29"))]["same_dates_avg_inflow"])


def test_the_features_never_read_later_days(daily: pd.DataFrame) -> None:
    known = dataset.add_history(daily.loc[daily["date"] <= "2025-05-10"])
    whole = dataset.add_history(daily)
    whole = whole.loc[whole["date"] <= "2025-05-10"].reset_index(drop=True)
    columns = ["user_id", "date", *dataset.FORECAST_FEATURE_COLUMNS]
    pd.testing.assert_frame_equal(known[columns], whole[columns], check_dtype=False)


def test_the_model_sees_two_sizes_of_the_same_life_as_one(daily: pd.DataFrame) -> None:
    """Ten times the money, same pattern: the inputs must be identical."""
    money = ["inflow_bdt", "outflow_bdt", "net_bdt", "balance_end_bdt"]
    rich = daily.assign(**{name: daily[name] * 10.0 for name in money})
    small = forecast.model_matrix(dataset.add_history(daily))
    large = forecast.model_matrix(dataset.add_history(rich))
    pd.testing.assert_frame_equal(small, large)


def test_quiet_days_are_scored_as_zero_not_skipped(small_db, tmp_path) -> None:
    """Windows holding a day with no transactions used to vanish from the scores."""
    from backend.data import split as split_module

    frame = dataset.make_frame(small_db)
    splits = split_module.load_splits(small_db)
    (tmp_path / forecast.META_FILE).write_text("{}", encoding="utf-8")
    joined, test_rows = evaluate.scored_cells(frame.features, frame.daily, splits, tmp_path)
    last = frame.features["date"].max()
    complete = test_rows["date"] + pd.Timedelta(days=dataset.HORIZON_DAYS) <= last
    assert len(joined) == int(complete.sum()) * dataset.HORIZON_DAYS
