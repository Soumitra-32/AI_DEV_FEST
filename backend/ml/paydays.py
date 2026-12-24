"""Where in the coming window a user's income lands.

The forecast predicts how much comes in over two weeks; this module decides on
which days. A weekday pattern suits a rider paid every Saturday, but it smears a
salary paid on the 1st across fourteen days, and the balance line then hides the
tight days just before payday.

Income on a fixed cycle (every 30 days, say) lands on the days it is next due
(:mod:`.habits`). Otherwise it is placed on the dates it arrived in earlier months, but only for users
whose own recent past shows that this places money better than the weekday
pattern does.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping, Optional

import numpy as np
import pandas as pd

from . import habits
from .dataset import HORIZON_DAYS, same_dates_in_past_months

#: How many earlier months are averaged for the date pattern.
MONTHS_BACK = 3

#: Days before the end of the history where the two patterns are compared.
CHECK_ORIGINS = (14, 21, 28)

#: The weekday pattern stays unless the date pattern misses by at least 10% less.
REQUIRED_RATIO = 0.9

#: Below this much history there is no earlier month to compare with.
MIN_HISTORY_DAYS = 60


@dataclass(frozen=True)
class DatedIncome:
    """Daily income of the users whose money arrives on repeating dates."""

    by_user: Mapping[str, pd.Series]
    #: ``user -> (first day of the history, cycle)`` for income on a fixed cycle
    cycles: Mapping[str, tuple[pd.Timestamp, habits.Cycle]] = field(default_factory=dict)

    def weights(self, user_id: str, start: pd.Timestamp, horizon_days: int) -> Optional[list[float]]:
        """Relative income for each day after ``start``; ``None`` when no date pattern applies."""
        found = self.cycles.get(str(user_id))
        if found is not None:
            first, cycle = found
            due = cycle.due((start - first).days, horizon_days)
            if len(due):
                return [1.0 if day in due else 0.0 for day in range(1, horizon_days + 1)]
        income = self.by_user.get(str(user_id))
        if income is None:
            return None
        days = pd.date_range(start + pd.Timedelta(days=1), periods=horizon_days, freq="D")
        expected = _date_shape(income.to_numpy(dtype=float)[None, :], pd.DatetimeIndex(income.index), days)[0]
        return expected.tolist() if expected.sum() > 0 else None


def _date_shape(values: np.ndarray, dates: pd.DatetimeIndex, days: pd.DatetimeIndex) -> np.ndarray:
    """Average income on the same dates of earlier months, ``(users, days)``."""
    months = [same_dates_in_past_months(values, dates, days, back) for back in range(1, MONTHS_BACK + 1)]
    stacked = np.stack(months)
    known = np.isfinite(stacked).sum(axis=0)
    return np.nansum(stacked, axis=0) / np.maximum(known, 1)


def _weekday_shape(values: np.ndarray, dates: pd.DatetimeIndex, days: pd.DatetimeIndex) -> np.ndarray:
    weekdays = np.array([date.weekday() for date in dates])
    return np.stack([values[:, weekdays == day.weekday()].mean(axis=1) for day in days], axis=1)


def _timing_error(shape: np.ndarray, actual: np.ndarray) -> np.ndarray:
    """Mean gap between the running totals when the true total is spread by ``shape``."""
    totals = shape.sum(axis=1, keepdims=True)
    share = np.where(totals > 0, shape / np.where(totals > 0, totals, 1.0), 1.0 / shape.shape[1])
    placed = share * actual.sum(axis=1, keepdims=True)
    return np.abs(np.cumsum(placed - actual, axis=1)).mean(axis=1)


def find_dated_income(daily: pd.DataFrame, horizon_days: int = HORIZON_DAYS) -> DatedIncome:
    """Users whose own past shows income arriving on repeating dates.

    ``daily`` must hold only what is known at the forecast date. Each comparison
    uses only the days before the stretch it judges.
    """
    if daily.empty:
        return DatedIncome({})
    table = daily.assign(date=pd.to_datetime(daily["date"])).pivot_table(
        index="user_id", columns="date", values="inflow_bdt", aggfunc="sum", fill_value=0.0
    )
    table = table.reindex(columns=pd.date_range(table.columns.min(), table.columns.max(), freq="D"), fill_value=0.0)
    dates = pd.DatetimeIndex(table.columns)
    if len(dates) < MIN_HISTORY_DAYS:
        return DatedIncome({})

    values = table.to_numpy(dtype=float)
    today = len(dates) - 1
    cycles = {
        str(user): (dates[0], cycle)
        for user, income in zip(table.index, values)
        if (cycle := habits.find_cycle(income, np.flatnonzero(income > 0), today)) is not None
    }
    by_date, by_weekday = np.zeros(len(table)), np.zeros(len(table))
    for back in CHECK_ORIGINS:
        cut = len(dates) - back
        known, days = pd.DatetimeIndex(dates[:cut]), pd.DatetimeIndex(dates[cut:cut + horizon_days])
        actual = values[:, cut:cut + horizon_days]
        by_date += _timing_error(_date_shape(values[:, :cut], known, days), actual)
        by_weekday += _timing_error(_weekday_shape(values[:, :cut], known, days), actual)
    dated = by_date < REQUIRED_RATIO * by_weekday
    return DatedIncome({str(user): table.loc[user] for user in table.index[dated]}, cycles)
