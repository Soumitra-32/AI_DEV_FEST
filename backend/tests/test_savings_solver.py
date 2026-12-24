"""Savings-solver tests (Phase 3): feasible = surplus − a share of the buffer, always honest.

The solver is pure rules — no model, no database — so these tests pin the
arithmetic directly: feasibility, the buffer formula, the three trade-offs
plus do-nothing, and the validation errors.
"""

from __future__ import annotations

import pytest

from backend.rules import savings_solver


def test_feasible_plan_keeps_the_buffer() -> None:
    solved = savings_solver.solve(
        goal_bdt=30000, months=6,
        monthly_surplus_bdt=8600, monthly_outflow_bdt=24000, monthly_fee_bdt=320,
    )
    assert solved.feasible is True
    assert solved.required_monthly_bdt == pytest.approx(5000.0)
    assert solved.safety_buffer_bdt == pytest.approx(2400.0)  # 3 days of outflow
    assert solved.buffer_monthly_bdt == pytest.approx(400.0)  # set aside once, over 6 months
    assert solved.feasible_monthly_bdt == pytest.approx(8600 - 400)
    assert len(solved.arithmetic) == 4
    assert "required monthly" in solved.arithmetic[0]
    assert "day(s)" in solved.arithmetic[1]


def test_infeasible_goal_says_so() -> None:
    solved = savings_solver.solve(
        goal_bdt=30000, months=6,
        monthly_surplus_bdt=5000, monthly_outflow_bdt=24000, monthly_fee_bdt=320,
    )
    assert solved.feasible is False
    assert solved.arithmetic[-1].startswith("not feasible")


def test_three_trade_offs_and_do_nothing_always_ship() -> None:
    solved = savings_solver.solve(
        goal_bdt=30000, months=6,
        monthly_surplus_bdt=5000, monthly_outflow_bdt=24000, monthly_fee_bdt=320,
    )
    kinds = [item.kind for item in solved.trade_offs]
    assert kinds == ["smaller_goal", "longer_time", "spending_lever", "do_nothing"]
    assert solved.do_nothing is not None
    assert solved.do_nothing["estimated_cost_bdt"] == pytest.approx(320 * 6)
    assert solved.do_nothing["horizon_months"] == 6


def test_rejects_bad_inputs() -> None:
    with pytest.raises(ValueError):
        savings_solver.solve(goal_bdt=0, months=6, monthly_surplus_bdt=5000, monthly_outflow_bdt=20000)
    with pytest.raises(ValueError):
        savings_solver.solve(goal_bdt=30000, months=0, monthly_surplus_bdt=5000, monthly_outflow_bdt=20000)


def test_negative_surplus_is_treated_as_zero() -> None:
    solved = savings_solver.solve(
        goal_bdt=30000, months=6,
        monthly_surplus_bdt=-100, monthly_outflow_bdt=20000,
    )
    assert solved.feasible is False
    assert solved.feasible_monthly_bdt == 0.0


def test_a_bigger_buffer_can_only_make_the_plan_harder() -> None:
    """The cushion is money kept aside, so more of it can never add feasibility."""
    tight = savings_solver.solve(
        goal_bdt=30000, months=6,
        monthly_surplus_bdt=8000, monthly_outflow_bdt=24000, buffer_days=1,
    )
    loose = savings_solver.solve(
        goal_bdt=30000, months=6,
        monthly_surplus_bdt=8000, monthly_outflow_bdt=24000, buffer_days=7,
    )
    assert loose.safety_buffer_bdt > tight.safety_buffer_bdt
    assert loose.feasible_monthly_bdt <= tight.feasible_monthly_bdt


def test_goal_is_split_across_the_months_exactly() -> None:
    solved = savings_solver.solve(
        goal_bdt=30000, months=7,
        monthly_surplus_bdt=9000, monthly_outflow_bdt=24000,
    )
    assert solved.required_monthly_bdt == pytest.approx(30000 / 7)


def test_no_room_never_offers_a_zero_goal_or_the_same_timeline() -> None:
    """With no monthly room, the goal-shaping trade-offs must not fake a number.

    ``aim for 0`` and ``stretch to 6 months`` for a 6-month goal read as advice
    but are meaningless, so both degrade to an honest "not this way".
    """
    solved = savings_solver.solve(
        goal_bdt=30000, months=6,
        monthly_surplus_bdt=600, monthly_outflow_bdt=37060.80, monthly_fee_bdt=320,
    )
    assert solved.feasible is False
    assert solved.feasible_monthly_bdt == 0.0
    by_kind = {item.kind: item for item in solved.trade_offs}
    assert by_kind["smaller_goal"].goal_bdt is None
    assert by_kind["smaller_goal"].months is None
    assert by_kind["smaller_goal"].code == "no_room"
    assert by_kind["longer_time"].months is None
    assert by_kind["longer_time"].code == "no_room"
    # the spending lever is then the only real option, so it must state the gap
    assert by_kind["spending_lever"].code == "free_up"
    assert by_kind["spending_lever"].gap_bdt == pytest.approx(5000)


def test_timeline_trade_off_never_shortens_the_requested_time() -> None:
    """A feasible 6-month plan must not be "improved" into 5 months — and the
    goal-shaping options must point at the goal itself, never at a bigger
    number dressed up as a reduction."""
    solved = savings_solver.solve(
        goal_bdt=30000, months=6,
        monthly_surplus_bdt=8600, monthly_outflow_bdt=24000,
    )
    longer = next(item for item in solved.trade_offs if item.kind == "longer_time")
    smaller = next(item for item in solved.trade_offs if item.kind == "smaller_goal")
    assert solved.feasible is True
    assert longer.months == 6
    assert longer.code == "fits"
    assert smaller.months == 6
    assert smaller.goal_bdt == pytest.approx(30000)
    assert smaller.code == "fits"


def test_timeline_trade_off_extends_when_the_goal_is_too_big() -> None:
    """The goal and the buffer together have to fit into the longer plan."""
    solved = savings_solver.solve(
        goal_bdt=30000, months=3,
        monthly_surplus_bdt=8600, monthly_outflow_bdt=24000,
    )
    longer = next(item for item in solved.trade_offs if item.kind == "longer_time")
    assert longer.months == 4  # ceil((30,000 + 2,400) / 8,600) = 4, more than the 3 asked
    assert longer.code == "extend_to"


@pytest.mark.parametrize("surplus", [900, 1500, 2483.3, 4999, 8600])
@pytest.mark.parametrize("months", [1, 3, 6, 12])
def test_every_suggested_plan_fits_when_it_is_checked(surplus: float, months: int) -> None:
    """Pressing "Check this instead" must never answer that the suggestion does not fit."""
    ask = {"monthly_surplus_bdt": surplus, "monthly_outflow_bdt": 24000}
    solved = savings_solver.solve(goal_bdt=30000, months=months, **ask)
    for option in solved.trade_offs:
        if option.code == "extend_to":
            assert option.months is not None and months < option.months <= savings_solver.MAX_MONTHS
            assert savings_solver.solve(goal_bdt=30000, months=option.months, **ask).feasible
        if option.code == "reduce_to":
            # The screen rounds the smaller goal down to a whole hundred.
            assert option.goal_bdt is not None
            goal = option.goal_bdt // 100 * 100
            assert goal == 0 or savings_solver.solve(goal_bdt=goal, months=months, **ask).feasible


def test_taking_longer_can_help_when_the_buffer_eats_a_short_plan() -> None:
    solved = savings_solver.solve(goal_bdt=9000, months=1, monthly_surplus_bdt=2000, monthly_outflow_bdt=24000)
    codes = {item.kind: (item.code, item.months) for item in solved.trade_offs}
    assert codes["smaller_goal"] == ("no_room", None)
    assert codes["longer_time"] == ("extend_to", 6)


def test_every_trade_off_has_wording_in_both_languages() -> None:
    """A new code without a sentence must fail here, not on somebody's screen."""
    from dataclasses import asdict

    from backend.genai import phrases

    cases = [(8600, 6), (8600, 3), (100, 6)]
    for surplus, months in cases:
        solved = savings_solver.solve(
            goal_bdt=30000, months=months, monthly_surplus_bdt=surplus, monthly_outflow_bdt=24000
        )
        for option in solved.trade_offs:
            bangla_text = phrases.trade_off(asdict(option), "bn")
            assert phrases.trade_off(asdict(option), "en")
            assert not any(char.isascii() and char.isalnum() for char in bangla_text)

