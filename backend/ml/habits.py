"""Two habits a person's own past can show: income on a fixed cycle, and weekly spending.

Both are claimed only when the history supports them. Assuming a weekly spending
pattern for everybody added noise to the forecast, and missing a 30-day income
cycle made it worst for students and for families living on remittances.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import numpy as np
import pandas as pd

#: Payments needed before the gap between them counts as a cycle.
MIN_CYCLE_PAYMENTS = 3
#: Shorter cycles are already covered by the weekday pattern.
MIN_CYCLE_DAYS = 10
#: Every past gap must be this close to the usual one.
CYCLE_SLACK_DAYS = 1
#: A payment later than this ends the cycle: something has changed.
MAX_OVERDUE_DAYS = 3
#: The expected amount is the middle one of the latest payments.
RECENT_PAYMENTS = 4

#: Spending history needed before a weekly habit can be judged.
MIN_HABIT_DAYS = 56
#: The last four weeks are each forecast from the days before them.
HABIT_WEEKS = 4
#: The weekday pattern must cut the squared error by at least 10% against even days.
HABIT_REQUIRED_RATIO = 0.9


@dataclass(frozen=True)
class Cycle:
    """Income every ``step`` days, last seen at position ``last``."""

    last: int
    step: int
    amount: float

    def due(self, today: int, horizon_days: int) -> np.ndarray:
        """Days after ``today`` (1 = tomorrow) on which money is due."""
        ahead = np.arange(1, horizon_days + 1)
        return ahead[(today + ahead - self.last) % self.step == 0]


def find_cycle(income: np.ndarray, paid: np.ndarray, today: int) -> Optional[Cycle]:
    """The cycle visible on day ``today``; ``paid`` holds the positions of past income days."""
    if len(paid) < MIN_CYCLE_PAYMENTS:
        return None
    gaps = np.diff(paid)
    step = int(np.median(gaps))
    if step < MIN_CYCLE_DAYS or np.abs(gaps - step).max() > CYCLE_SLACK_DAYS:
        return None
    if today - paid[-1] > step + MAX_OVERDUE_DAYS:
        return None
    return Cycle(int(paid[-1]), step, float(np.median(income[paid[-RECENT_PAYMENTS:]])))


def cycle_income(income: np.ndarray, horizon_days: int) -> np.ndarray:
    """Expected income per day over the days after each day; NaN where no cycle is visible.

    ``income`` is one user's daily income without gaps. Position ``i`` reads
    ``income[: i + 1]`` only.
    """
    expected = np.full(len(income), np.nan)
    paid = np.flatnonzero(income > 0)
    for count in range(MIN_CYCLE_PAYMENTS, len(paid) + 1):
        until = paid[count] if count < len(paid) else len(income)
        for today in range(int(paid[count - 1]), int(until)):
            cycle = find_cycle(income, paid[:count], today)
            if cycle is None:
                break
            expected[today] = len(cycle.due(today, horizon_days)) * cycle.amount / horizon_days
    return expected


def _weekday_level(values: np.ndarray, weekdays: np.ndarray) -> np.ndarray:
    """Each user's mean per weekday, ``(users, 7)``."""
    return np.stack([values[:, weekdays == day].mean(axis=1) for day in range(7)], axis=1)


def weekly_spenders(daily: pd.DataFrame) -> frozenset[str]:
    """Users whose own last weeks were better explained by their weekday pattern than by even days.

    ``daily`` must hold only what is known at the forecast date.
    """
    if daily.empty:
        return frozenset()
    table = daily.assign(date=pd.to_datetime(daily["date"])).pivot_table(
        index="user_id", columns="date", values="outflow_bdt", aggfunc="sum", fill_value=0.0
    )
    days = pd.date_range(table.columns.min(), table.columns.max(), freq="D")
    values = table.reindex(columns=days, fill_value=0.0).to_numpy(dtype=float)
    if len(days) < MIN_HABIT_DAYS:
        return frozenset()
    weekdays = np.array([day.weekday() for day in days])
    by_weekday, by_even = np.zeros(len(values)), np.zeros(len(values))
    for week in range(1, HABIT_WEEKS + 1):
        cut = len(days) - 7 * week
        actual = values[:, cut:cut + 7]
        even = actual.mean(axis=1, keepdims=True)
        level = _weekday_level(values[:, :cut], weekdays[:cut])[:, weekdays[cut:cut + 7]]
        share = level / np.maximum(level.mean(axis=1, keepdims=True), 1e-9)
        by_weekday += ((share * even - actual) ** 2).sum(axis=1)
        by_even += ((even - actual) ** 2).sum(axis=1)
    return frozenset(str(user) for user in table.index[by_weekday < HABIT_REQUIRED_RATIO * by_even])
