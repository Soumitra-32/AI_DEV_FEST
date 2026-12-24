"""Forecast service: model predictions shaped into the frozen API contract.

Serving path: last-28-day history -> LightGBM 14-day means -> calendar
spread -> per-day rows, calibrated range, safe-to-spend and pressure days.
Falls back to the trailing-average shape when artifacts are missing, so the API
degrades instead of failing (the provenance ``source`` says which path served
the request).

Net always means ``inflow - outflow - fees``, so a day's figures add up on the card.
"""

from __future__ import annotations

import json
import logging
from dataclasses import asdict, dataclass
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Literal, Optional

import pandas as pd
from lightgbm.basic import LightGBMError

from backend.data import features as user_features
from backend.data import generator
from backend.ml import dataset as forecast_dataset
from backend.ml import evaluate as forecast_evaluate
from backend.ml import explain as ml_explain
from backend.ml import forecast as forecast_model
from backend.ml import intervals
from backend.rules import pressure_days as pressure_rules
from backend.rules import safe_to_spend as safe_rules
from backend.rules import savings_solver

logger = logging.getLogger("shonchoy.forecast_service")

#: What can go wrong reading model files: missing, truncated, or not a booster.
ARTIFACT_ERRORS = (OSError, ValueError, KeyError, RuntimeError, LightGBMError)

#: The day before the month-end squeeze starts, so the window opens on the 28th.
MONTH_END_AS_OF_DAY = forecast_evaluate.PRESSURE_WINDOW_START_DAY - 1

#: The API's name for each level: the model, the user's own average, or the rule.
NET_SOURCES = {"model": "model", "anchor_level": "anchor", "rule": "difference"}

SAFETY_BUFFER_DAYS = savings_solver.SAFETY_BUFFER_DAYS
METRICS_FILE = forecast_evaluate.METRICS_FILE

#: The model is swapped for the user's own trailing average only when, on this
#: user's own past, that average missed by less than this share of the model's
#: miss. Misses are compared by size. An earlier check averaged signed misses,
#: which cancel out over a pay cycle and flatter the plain average: it replaced
#: the model for 71% of validation users and nearly doubled the served error.
OWN_AVERAGE_REQUIRED_RATIO = 0.8

#: Past two-week stretches needed before that comparison says anything.
MIN_PAST_WINDOWS = 3


def _metrics_block(artifact_dir: str | Path) -> Optional[dict[str, Any]]:
    """The trained model's held-out accuracy, for the ``/metrics`` card.

    Read from the evaluation written by ``backend/scripts/train_all.py`` so the
    API reports the number the offline run measured instead of recomputing one.
    """
    path = Path(artifact_dir) / METRICS_FILE
    if not path.exists():
        return None
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
        outflow = payload["cumulative"]["outflow"]
        baseline = min(
            forecast_evaluate.baselines.BASELINE_NAMES,
            key=lambda name: outflow[name]["mae"],
        )
        net = payload["cumulative"].get("net")
    except (KeyError, ValueError, OSError):
        return None
    block = {
        "model_name": "lightgbm_14d_mean",
        "mae_bdt": outflow["model"]["mae"],
        "rmse_bdt": outflow["model"]["rmse"],
        "baseline_name": baseline,
        "baseline_mae_bdt": outflow[baseline]["mae"],
        "improvement_pct": outflow["improvement_over_best_pct"],
    }
    if net:
        block["net_mae_bdt"] = net["model"]["mae"]
        block["net_baseline_name"] = min(
            forecast_evaluate.baselines.BASELINE_NAMES,
            key=lambda name: net[name]["mae"],
        )
        block["net_improvement_pct"] = net["improvement_over_best_pct"]
    return block


@dataclass(frozen=True)
class _Level:
    """Mean daily flows to serve, and which engine they came from."""

    inflow: float
    outflow: float
    fee: float
    code: Literal["model", "anchor_level", "rule"]
    params: dict[str, float]


def _history(
    transactions: pd.DataFrame, cfg: Any, cutoff: Optional[pd.Timestamp]
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """``(transactions, daily)`` known at the cutoff; nothing later may leak in."""
    known = transactions
    if cutoff is not None:
        stamps = pd.to_datetime(transactions["timestamp"])
        known = transactions.loc[stamps < cutoff + pd.Timedelta(days=1)]
        if known.empty:
            raise ValueError(f"no history on or before as_of {cutoff.date().isoformat()!r}")
    daily = forecast_dataset.complete_calendar(forecast_dataset.daily_flows(known, cfg))
    return known, daily


def _cutoff(as_of: Any, window: str, transactions: pd.DataFrame) -> Optional[pd.Timestamp]:
    """The last day of history to use, or ``None`` for everything."""
    if as_of is not None:
        try:
            return pd.to_datetime(as_of).normalize()
        except (ValueError, TypeError) as exc:
            raise ValueError(f"as_of must be an ISO date, got {as_of!r}") from exc
    if window != "month_end":
        return None
    last = pd.to_datetime(transactions["timestamp"]).max().normalize()
    if last.day < MONTH_END_AS_OF_DAY:
        last = last - pd.offsets.MonthEnd(1)
    return last.replace(day=MONTH_END_AS_OF_DAY)


def _featured(daily: pd.DataFrame) -> pd.DataFrame:
    featured = forecast_dataset.add_history(daily)
    if featured.empty:
        raise ValueError("not enough history to forecast (need 28 days)")
    return featured


def _opening_balance(transactions: pd.DataFrame) -> float:
    return float(transactions.sort_values("timestamp", kind="stable")["balance_after"].iloc[-1])


def _trailing_level(daily: pd.DataFrame, days: int) -> tuple[float, float, float]:
    """Mean daily ``(inflow, outflow, fee)`` over the last ``days`` calendar days."""
    tail = daily.sort_values("date").tail(days)
    return (
        float(tail["inflow_bdt"].mean()),
        float(tail["outflow_bdt"].mean()),
        float(tail["fee_bdt"].mean()),
    )


def _past_misses(featured: pd.DataFrame, boosters: Any) -> Optional[tuple[float, float, int]]:
    """How far off two-week forecasts were on this user's own past.

    Returns ``(model miss, own-average miss, stretches)``, both the mean size of
    the error in taka, or ``None`` with too little history. Each row of
    ``featured`` holds only what was known on its date, so nothing peeks at the
    stretch it is judged on.
    """
    horizon = forecast_model.HORIZON_DAYS
    rows = featured.sort_values("date").reset_index(drop=True)
    origins = list(range(len(rows) - 1 - horizon, -1, -horizon))
    if len(origins) < MIN_PAST_WINDOWS:
        return None
    ahead = rows["net_bdt"].rolling(horizon).sum().shift(-horizon)
    actual = ahead.iloc[origins].to_numpy(dtype=float)
    past = rows.iloc[origins]
    model = forecast_model.predict_mean(past, boosters=boosters)["mean_net"].to_numpy(dtype=float) * horizon
    average = past["roll_28_net"].to_numpy(dtype=float) * horizon
    return float(abs(model - actual).mean()), float(abs(average - actual).mean()), len(origins)


def _serve_level(daily: pd.DataFrame, featured: pd.DataFrame, artifacts: Path) -> _Level:
    """Choose the level to serve: the model, the user's own trailing mean, or the rule."""
    last_row = featured.sort_values("date").iloc[[-1]]
    try:
        boosters = forecast_model.load(artifacts)
        means = forecast_model.predict_mean(last_row, boosters=boosters).iloc[0]
        if means["source"] != "model":
            raise RuntimeError("a forecast booster is missing")
        checked = _past_misses(featured, boosters)
    except ARTIFACT_ERRORS as exc:
        logger.warning("serving the trailing-average forecast: %s: %s", type(exc).__name__, exc)
        return _Level(*_trailing_level(daily, 7), "rule", {})

    if checked is not None and checked[1] < OWN_AVERAGE_REQUIRED_RATIO * checked[0]:
        return _Level(
            *_trailing_level(daily, 28), "anchor_level",
            {
                "windows": checked[2],
                "model_miss_bdt": round(checked[0], 2),
                "own_average_miss_bdt": round(checked[1], 2),
            },
        )
    return _Level(
        float(means["mean_inflow"]), float(means["mean_outflow"]), float(means["mean_fee"]), "model", {}
    )


def _daily_rows(
    level: _Level, daily: pd.DataFrame, start: pd.Timestamp, horizon_days: int
) -> list[dict[str, Any]]:
    """Spread the level over the calendar; every row balances to its own net."""
    user_id = str(daily["user_id"].iloc[0])
    means = pd.DataFrame({
        "mean_inflow": [level.inflow], "mean_outflow": [level.outflow], "mean_fee": [level.fee],
    })
    spread = forecast_evaluate.spread_predictions(
        pd.DataFrame({"user_id": [user_id], "date": [start]}), means, daily, horizon_days,
    )
    return [
        {
            "date": (start + timedelta(days=int(row["horizon"]))).date().isoformat(),
            "inflow": float(row["predicted_inflow"]), "outflow": float(row["predicted_outflow"]),
            "fee": float(row["predicted_fee"]), "net": float(row["predicted_net"]),
        }
        for _, row in spread.iterrows()
    ]


@dataclass(frozen=True)
class _Band:
    """Cumulative-net range per day, plus the extra margin under its lowest point."""

    low: list[float]
    high: list[float]
    floor_margin: float


def _band(
    last_row: pd.DataFrame, daily: pd.DataFrame, artifacts: Path, horizon_days: int
) -> Optional[_Band]:
    """The calibrated range, or ``None`` when none covers this horizon."""
    if horizon_days > forecast_model.HORIZON_DAYS:
        return None
    try:
        model = intervals.load(artifacts)
        if model is None:
            return None
        scaled = intervals.attach_scale(last_row, daily)
        low, high = intervals.predict(model, scaled, horizon_days)
        margin = float(intervals.floor_margin(model, scaled)[0])
    except ARTIFACT_ERRORS as exc:
        logger.warning("serving the forecast without its range: %s: %s", type(exc).__name__, exc)
        return None
    return _Band(low[0].tolist(), high[0].tolist(), margin)


def _range_block(artifact_dir: Path) -> Optional[dict[str, Any]]:
    """The range's target and its measured behaviour on held-out users."""
    scores = forecast_evaluate.read_metrics(artifact_dir).get("forecast_range")
    if not isinstance(scores, dict):
        return None
    return {
        "target_coverage_pct": scores["target_coverage_pct"],
        "measured_coverage_pct": scores["model"]["coverage_pct"],
        "floor_held_pct": scores["floor_held_pct"],
        "test_users": scores["test_users"],
    }


def _provenance(
    level: _Level, horizon_days: int, start: date, window_net: float, pressure: dict[str, str]
) -> dict[str, Any]:
    first = (start + timedelta(days=1)).isoformat()
    prediction = f"Next {horizon_days} days from {first}: net about {window_net:,.0f} taka after fees."
    cushion = f"the wallet keeps a {SAFETY_BUFFER_DAYS:g}-day spending cushion"
    if level.code == "model":
        assumption = f"14-day mean flow from the trained model, spread by your own calendar pattern; {cushion}."
    elif level.code == "anchor_level":
        assumption = (
            "Level from your own trailing-28-day average (anchor fallback): on your last "
            f"{level.params['windows']} two-week stretches the model missed by "
            f"{level.params['model_miss_bdt']:,.0f} taka against "
            f"{level.params['own_average_miss_bdt']:,.0f} for your own average."
        )
    else:
        assumption = "Trailing 7-day average, because the trained model could not be loaded."
    if pressure:
        tightest = min(pressure)
        explanation = f"First tight day is {tightest}; {len(pressure)} pressure day(s) in this window."
    else:
        explanation = "No pressure day in this window — the wallet stays above the buffer."
    return {
        "prediction": prediction,
        "assumption": assumption,
        "explanation": explanation,
        "source": "rule" if level.code == "rule" else "model",
        "code": level.code,
        "params": {
            **level.params,
            "horizon_days": horizon_days,
            "window_net_bdt": round(window_net, 2),
            "buffer_days": SAFETY_BUFFER_DAYS,
            "pressure_days": len(pressure),
        },
    }


def build_forecast(
    user_id: str,
    horizon_days: int = 14,
    include_pressure_days: bool = True,
    db_path: str | Path | None = None,
    artifact_dir: str | Path | None = None,
    safety_buffer_bdt: Optional[float] = None,
    as_of: Any = None,
    window: Literal["latest", "month_end"] = "latest",
    include_drivers: bool = False,
    language: str = "bn",
) -> dict[str, Any]:
    """Build the ``ForecastResponse`` payload for one user.

    ``as_of`` (ISO date) or ``window="month_end"`` places the window: only
    history on or before that date is used — flows, balance and shape alike — so
    a past window is forecast exactly as it would have been on the day.
    """
    path = Path(db_path) if db_path else user_features.default_db_path()
    artifacts = Path(artifact_dir) if artifact_dir else forecast_model.ARTIFACT_DIR
    transactions = user_features.load_transactions(path, [user_id])
    if transactions.empty:
        raise KeyError(f"unknown user {user_id}")
    cutoff = _cutoff(as_of, window, transactions)
    transactions, daily = _history(transactions, generator.load_config(), cutoff)
    featured = _featured(daily)
    last_row = featured.sort_values("date").iloc[[-1]]
    start = pd.Timestamp(last_row["date"].iloc[0]).normalize()
    horizon_days = max(1, min(int(horizon_days), 60))

    level = _serve_level(daily, featured, artifacts)
    rows = _daily_rows(level, daily, start, horizon_days)
    window_net = sum(row["net"] for row in rows)
    buffer_bdt = (
        float(safety_buffer_bdt)
        if safety_buffer_bdt is not None
        else sum(row["outflow"] for row in rows) / horizon_days * SAFETY_BUFFER_DAYS
    )

    opening = _opening_balance(transactions)
    pressure: dict[str, str] = {}
    if include_pressure_days:
        preview = [{"date": row["date"], "predicted_net_bdt": row["net"]} for row in rows]
        pressure = {
            item.date: item.reason_code
            for item in pressure_rules.detect(preview, opening, buffer_bdt)
        }

    band = _band(last_row, daily, artifacts, horizon_days)
    days: list[dict[str, Any]] = []
    running = opening
    for index, row in enumerate(rows):
        running += row["net"]
        # The served line may come from the user's own average while the range comes
        # from the quantile models, so the range is widened to always contain it.
        low = min(opening + band.low[index], running) if band else None
        high = max(opening + band.high[index], running) if band else None
        days.append({
            "date": row["date"],
            "predicted_inflow_bdt": round(row["inflow"], 2),
            "predicted_outflow_bdt": round(row["outflow"], 2),
            "predicted_fee_bdt": round(row["fee"], 2),
            "predicted_net_bdt": round(row["net"], 2),
            "predicted_balance_bdt": round(running, 2),
            "balance_low_bdt": None if low is None else round(low, 2),
            "balance_high_bdt": None if high is None else round(high, 2),
            "is_pressure_day": row["date"] in pressure,
            "pressure_reason": pressure.get(row["date"]),
        })
    safe = safe_rules.compute(
        [(day["date"], day["balance_low_bdt"] if band else day["predicted_balance_bdt"]) for day in days],
        opening_balance_bdt=opening,
        safety_buffer_bdt=buffer_bdt,
        basis="range" if band else "forecast",
        margin_bdt=band.floor_margin if band else 0.0,
    )

    # The SHAP "why" behind the outflow model's number. ``ml.explain`` degrades to
    # an empty list when shap or the artifacts are unavailable. Opt-in because
    # callers that only read the numbers should not pay for an explainer.
    drivers: list[dict[str, Any]] = []
    if include_drivers:
        drivers = [
            driver.as_dict()
            for driver in ml_explain.top_drivers(
                last_row, flow="outflow", language=language, artifact_dir=str(artifacts)
            )
        ]
    return {
        "days": days,
        "pressure_days": sorted(pressure),
        "drivers": drivers,
        "window_net": round(window_net, 2),
        "window_inflow": round(sum(row["inflow"] for row in rows), 2),
        "window_outflow": round(sum(row["outflow"] for row in rows), 2),
        "window_fees": round(sum(row["fee"] for row in rows), 2),
        "safety_buffer_bdt": round(buffer_bdt, 2),
        "opening_balance_bdt": round(opening, 2),
        "safe_to_spend": asdict(safe),
        "range": _range_block(artifacts) if band else None,
        "month_end_lift_pct": round(
            (forecast_evaluate.month_end_lift(daily).get(user_id, 1.0) - 1.0) * 100.0, 1
        ),
        "generated_from": start.date().isoformat(),
        "net_source": NET_SOURCES[level.code],
        "metrics": _metrics_block(artifacts),
        "provenance": _provenance(level, horizon_days, start.date(), window_net, pressure),
    }
