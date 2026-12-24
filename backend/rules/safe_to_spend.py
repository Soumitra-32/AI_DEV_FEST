"""Safe to spend: what is free after the lowest point ahead and the safety buffer.

``amount = max(0, lowest projected balance - safety buffer)``

The projected path already contains the user's usual spending, so the amount is
what they can spend *on top of* it. The path used is the cautious edge of the
forecast range when one exists: a single best-guess line would be wrong on the
low side about half the time, which is the expensive side to be wrong on.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Sequence


@dataclass(frozen=True)
class SafeToSpend:
    amount_bdt: float
    lowest_balance_bdt: float
    lowest_date: str
    safety_buffer_bdt: float
    horizon_days: int
    basis: Literal["range", "forecast"]


def compute(
    balances: Sequence[tuple[str, float]],
    opening_balance_bdt: float,
    safety_buffer_bdt: float,
    basis: Literal["range", "forecast"],
    margin_bdt: float = 0.0,
) -> SafeToSpend:
    """Work out the spare money from ``(date, balance)`` pairs in date order.

    Today's balance caps the answer: money expected to arrive later in the window
    cannot be spent now, however good the outlook is. ``margin_bdt`` is the extra
    caution the calibrated range asks for below its own lowest point.
    """
    if not balances:
        raise ValueError("safe-to-spend needs at least one projected day")
    lowest_date, lowest = min(balances, key=lambda item: item[1])
    floor = min(lowest - max(float(margin_bdt), 0.0), float(opening_balance_bdt))
    return SafeToSpend(
        amount_bdt=round(max(floor - float(safety_buffer_bdt), 0.0), 2),
        lowest_balance_bdt=round(floor, 2),
        lowest_date=lowest_date,
        safety_buffer_bdt=round(float(safety_buffer_bdt), 2),
        horizon_days=len(balances),
        basis=basis,
    )
