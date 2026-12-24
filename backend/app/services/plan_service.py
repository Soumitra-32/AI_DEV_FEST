"""Savings-plan service: a normal past month shaped into the frozen plan contract."""

from __future__ import annotations

from dataclasses import asdict
from pathlib import Path
from typing import Any

from backend.data import features as user_features
from backend.data import generator
from backend.genai import phrases
from backend.ml import dataset as forecast_dataset
from backend.rules import savings_solver, typical_month

from . import forecast_service


def _typical_month(user_id: str, db_path: str | Path | None) -> typical_month.TypicalMonth:
    path = Path(db_path) if db_path else user_features.default_db_path()
    transactions = user_features.load_transactions(path, [user_id])
    daily = forecast_dataset.daily_flows(transactions, generator.load_config())
    return typical_month.measure(forecast_dataset.complete_calendar(daily))


def _basis(month: typical_month.TypicalMonth) -> str:
    if month.months:
        return f"Monthly surplus is the middle one of {month.months} full month(s) of history"
    return "There is no full month of history yet, so the days so far are scaled to a month"


def build_plan(
    user_id: str,
    goal_bdt: float,
    months: int,
    db_path: str | Path | None = None,
    artifact_dir: str | Path | None = None,
) -> dict[str, Any]:
    """Solve the plan from the user's own full months; the forecast adds the tight days."""
    outlook = forecast_service.build_forecast(
        user_id, horizon_days=14, include_pressure_days=True,
        db_path=db_path, artifact_dir=artifact_dir,
    )
    month = _typical_month(user_id, db_path)
    solved = savings_solver.solve_for_month(float(goal_bdt), int(months), month)
    feasible_text = (
        f"{goal_bdt:,.0f} in {months} months needs {solved.required_monthly_bdt:,.0f}/month; "
        f"you can keep about {solved.feasible_monthly_bdt:,.0f}/month while building the buffer."
    )
    if solved.feasible:
        prediction = f"Feasible: {feasible_text}"
        explanation = "A normal month covers the goal and its share of the safety buffer."
    else:
        prediction = f"Not feasible as stated: {feasible_text}"
        explanation = "Pick a trade-off below, or free up monthly cash to close the gap."
    return {
        "goal_bdt": float(goal_bdt),
        "months": int(months),
        "feasible": solved.feasible,
        "required_monthly_bdt": solved.required_monthly_bdt,
        "forecasted_surplus_bdt": solved.forecasted_surplus_bdt,
        "safety_buffer_bdt": solved.safety_buffer_bdt,
        "buffer_monthly_bdt": solved.buffer_monthly_bdt,
        "feasible_monthly_bdt": solved.feasible_monthly_bdt,
        "arithmetic": list(solved.arithmetic),
        "trade_offs": [
            {
                "kind": item.kind,
                "code": item.code,
                "description": phrases.trade_off(asdict(item), "en"),
                "description_bn": phrases.trade_off(asdict(item), "bn"),
                "gap_bdt": item.gap_bdt,
                "monthly_bdt": item.monthly_bdt,
                "goal_bdt": item.goal_bdt,
                "months": item.months,
            }
            for item in solved.trade_offs
        ],
        "do_nothing": dict(solved.do_nothing or {}),
        "pressure_days": outlook["pressure_days"],
        "provenance": {
            "prediction": prediction,
            "assumption": (
                f"{_basis(month)}; the buffer is {savings_solver.SAFETY_BUFFER_DAYS:g} "
                "days of typical spending, set aside once over the plan."
            ),
            "explanation": explanation,
            "source": "rule",
            "code": "full_months" if month.months else "partial_month",
            "params": {"months": month.months, "buffer_days": savings_solver.SAFETY_BUFFER_DAYS},
        },
    }

