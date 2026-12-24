"""What a person's own full months say about a normal month.

The savings planner needs a *monthly* figure. Stretching the 14-day forecast to a
month cannot give one: a payday inside the window counts a whole salary against
half a month of spending. Full calendar months hold the paydays and the bills
together, and the middle one is used so that a single exceptional payment cannot
make a goal look easy, as it would with an average.
"""

from __future__ import annotations

from dataclasses import dataclass

import pandas as pd

#: A wallet's first or last transaction rarely falls on the first or last day.
MAX_MISSING_DAYS = 2
DAYS_PER_MONTH = 30.0


@dataclass(frozen=True)
class TypicalMonth:
    #: Left over after spending and fees; negative when a normal month overspends.
    surplus_bdt: float
    outflow_bdt: float
    fee_bdt: float
    #: Full months behind the figures; 0 when there was none and days were scaled up.
    months: int


def measure(daily: pd.DataFrame) -> TypicalMonth:
    """Summarise one user's ``daily`` flows, one row per day.

    Days without a payment may be absent: a month counts as full when the history
    starts before it and ends after it, not when something happened every day.
    """
    if daily.empty:
        raise ValueError("a typical month needs at least one day of history")
    flows = daily[["net_bdt", "outflow_bdt", "fee_bdt"]]
    dates = pd.to_datetime(daily["date"])
    first, last = dates.min(), dates.max()
    slack = pd.Timedelta(days=MAX_MISSING_DAYS)
    months = pd.period_range(first, last, freq="M")
    full = [
        month
        for month in months
        if first <= month.start_time + slack and last >= month.end_time.normalize() - slack
    ]
    if not full:
        scaled = flows.sum() / ((last - first).days + 1) * DAYS_PER_MONTH
        return TypicalMonth(float(scaled["net_bdt"]), float(scaled["outflow_bdt"]), float(scaled["fee_bdt"]), 0)
    totals = flows.groupby(dates.dt.to_period("M")).sum()
    middle = totals.reindex(full, fill_value=0.0).median()
    return TypicalMonth(
        surplus_bdt=float(middle["net_bdt"]),
        outflow_bdt=float(middle["outflow_bdt"]),
        fee_bdt=float(middle["fee_bdt"]),
        months=len(full),
    )
