"""Savings-plan solver (rules layer): feasible = surplus − a share of the buffer.

Takes what is left over in a normal month (``rules.typical_month``) and answers
the demo question "can I save ৳30,000 in 6 months" with honest arithmetic:

* ``forecasted_surplus_bdt`` — what the middle one of the full months leaves over;
* ``safety_buffer_bdt`` — a few days of typical outflow, so the plan survives
  the month-end squeeze (never invented by the LLM — computed here);
* ``buffer_monthly_bdt`` — that buffer spread over the plan. It is money kept,
  not spent, so it is set aside once rather than again every month;
* ``feasible_monthly_bdt`` — what is left after the buffer's share;
* ``feasible`` — required ≤ feasible;
* three trade-offs always ship with the verdict (smaller goal, longer time,
  spending lever), plus the do-nothing cost (fees the user keeps paying).

The LLM (Phase 4) only verbalises these numbers; it never computes them.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field, replace
from typing import Literal

from .typical_month import TypicalMonth

#: Days of typical spending kept in the wallet: the length of a month-end squeeze.
SAFETY_BUFFER_DAYS = 3.0
#: The longest plan the app accepts; a longer one is not worth suggesting.
MAX_MONTHS = 36


@dataclass(frozen=True)
class TradeOff:
    kind: Literal["smaller_goal", "longer_time", "spending_lever", "do_nothing"]
    #: What the option amounts to; wording lives in ``genai.phrases``.
    code: Literal["no_room", "fits", "reduce_to", "extend_to", "free_up", "keep_paying"]
    monthly_bdt: float | None = None
    goal_bdt: float | None = None
    months: int | None = None
    #: Taka a month to free up (``free_up``) or lost to fees (``keep_paying``).
    gap_bdt: float | None = None


@dataclass(frozen=True)
class SavingsPlan:
    feasible: bool
    required_monthly_bdt: float
    forecasted_surplus_bdt: float
    safety_buffer_bdt: float
    buffer_monthly_bdt: float
    feasible_monthly_bdt: float
    arithmetic: list[str] = field(default_factory=list)
    trade_offs: list[TradeOff] = field(default_factory=list)
    do_nothing: dict | None = None


def _round2(value: float) -> float:
    return round(float(value), 2)


def solve(
    goal_bdt: float,
    months: int,
    monthly_surplus_bdt: float,
    monthly_outflow_bdt: float,
    monthly_fee_bdt: float = 0.0,
    buffer_days: float = SAFETY_BUFFER_DAYS,
) -> SavingsPlan:
    """Solve the savings plan from a monthly surplus.

    ``buffer_days`` is how many days of the user's typical outflow we insist on
    keeping in the wallet, built up evenly over the plan. Three days is the month-end squeeze window this
    product is about: long enough to absorb the pressure days the forecast
    flags, short enough that it does not silently eat a whole week of a daily
    wage earner's income.
    """
    if goal_bdt <= 0:
        raise ValueError("goal_bdt must be positive")
    if months < 1:
        raise ValueError("months must be >= 1")
    if monthly_surplus_bdt < 0:
        monthly_surplus_bdt = 0.0

    required = float(goal_bdt) / int(months)
    buffer_days = max(float(buffer_days), 0.0)
    safety_buffer = max(float(monthly_outflow_bdt) * buffer_days / 30.0, 0.0)
    buffer_monthly = safety_buffer / int(months)
    feasible_monthly = max(float(monthly_surplus_bdt) - buffer_monthly, 0.0)
    feasible = required <= feasible_monthly

    arithmetic = [
        f"required monthly = {goal_bdt:,.0f} / {months} = {required:,.2f}",
        f"safety buffer = {buffer_days:g} day(s) of typical outflow = {safety_buffer:,.2f}, "
        f"set aside once: / {months} = {buffer_monthly:,.2f} a month",
        f"feasible monthly = surplus {monthly_surplus_bdt:,.2f} - buffer share {buffer_monthly:,.2f} = {feasible_monthly:,.2f}",
        "feasible" if feasible else "not feasible with the buffer kept",
    ]

    # ``feasible_monthly`` is 0 when building the buffer eats the whole surplus, and
    # then "aim for 0" is not an option. Taking longer can still be one, because the
    # buffer weighs less on each month of a longer plan.
    smaller_goal = feasible_monthly * months
    # The timeline trade-off is "take longer", so it may never come back shorter
    # than what the user asked for: a feasible plan simply needs no extension.
    longer_time = (
        max(int(math.ceil((goal_bdt + safety_buffer) / monthly_surplus_bdt)), months)
        if monthly_surplus_bdt > 0
        else None
    )
    lever_gap = max(required - feasible_monthly, 0.0)

    # When the goal already fits, "reduce to a BIGGER number" would be nonsense, so
    # both goal-shaping options point at the goal itself.
    if feasible:
        smaller = TradeOff("smaller_goal", "fits", goal_bdt=_round2(goal_bdt), months=months)
        longer = TradeOff("longer_time", "fits", goal_bdt=_round2(goal_bdt), months=months)
    else:
        smaller = (
            TradeOff("smaller_goal", "reduce_to", goal_bdt=_round2(smaller_goal), months=months)
            if feasible_monthly > 0
            else TradeOff("smaller_goal", "no_room")
        )
        longer = (
            TradeOff("longer_time", "extend_to", goal_bdt=_round2(goal_bdt), months=longer_time)
            if longer_time is not None and longer_time <= MAX_MONTHS
            else TradeOff("longer_time", "no_room", goal_bdt=_round2(goal_bdt))
        )
    longer_share = safety_buffer / (longer.months or months)
    trade_offs = [
        replace(smaller, monthly_bdt=_round2(feasible_monthly)),
        replace(longer, monthly_bdt=_round2(max(float(monthly_surplus_bdt) - longer_share, 0.0))),
        TradeOff(
            "spending_lever",
            "free_up" if lever_gap > 0 else "fits",
            monthly_bdt=_round2(feasible_monthly),
            gap_bdt=_round2(lever_gap) if lever_gap > 0 else None,
        ),
        TradeOff("do_nothing", "keep_paying", gap_bdt=_round2(monthly_fee_bdt)),
    ]
    do_nothing = {
        "description": "No change to saving or cash-out habits.",
        "estimated_cost_bdt": _round2(float(monthly_fee_bdt) * months),
        "horizon_months": months,
    }
    return SavingsPlan(
        feasible=feasible,
        required_monthly_bdt=_round2(required),
        forecasted_surplus_bdt=_round2(float(monthly_surplus_bdt)),
        safety_buffer_bdt=_round2(safety_buffer),
        buffer_monthly_bdt=_round2(buffer_monthly),
        feasible_monthly_bdt=_round2(feasible_monthly),
        arithmetic=arithmetic,
        trade_offs=trade_offs,
        do_nothing=do_nothing,
    )


def solve_for_month(goal_bdt: float, months: int, month: TypicalMonth) -> SavingsPlan:
    """The plan the app gives; the goal back-test calls this too, so both judge alike."""
    return solve(
        goal_bdt=goal_bdt,
        months=months,
        monthly_surplus_bdt=month.surplus_bdt,
        monthly_outflow_bdt=month.outflow_bdt,
        monthly_fee_bdt=month.fee_bdt,
    )
