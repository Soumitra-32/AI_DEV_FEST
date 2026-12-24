"""Forecast endpoint (Phase 3).

Thin by design: auth -> feature flag -> service -> frozen schema. All math
lives in ``backend.ml`` / ``backend.rules`` via ``forecast_service``; this
module only maps the payload onto ``ForecastResponse``.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import TypeAdapter

from ..config import Settings, get_settings
from ..deps import CurrentUser
from ..schemas import DayForecast, Driver, ForecastRequest, ForecastResponse
from ..services import forecast_service

router = APIRouter(tags=["forecast"])

_day_adapter = TypeAdapter(DayForecast)
_driver_adapter = TypeAdapter(Driver)


def _disabled() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="forecast is switched off (FEATURE_FORECAST=0)",
    )


@router.post("/forecast", response_model=ForecastResponse, summary="14-day cash-flow forecast")
def get_forecast(
    body: ForecastRequest,
    user_id: CurrentUser,
    settings: Annotated[Settings, Depends(get_settings)],
) -> ForecastResponse:
    """Serve the LightGBM forecast plus pressure days for the caller's user."""
    if not settings.feature_forecast:
        raise _disabled()
    try:
        payload = forecast_service.build_forecast(
            user_id,
            horizon_days=body.horizon_days,
            include_pressure_days=body.include_pressure_days,
            db_path=settings.db_path,
            as_of=body.as_of.isoformat() if body.as_of is not None else None,
            window=body.window,
            include_drivers=body.include_drivers,
            language=body.language,
        )
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    days = [_day_adapter.validate_python(item) for item in payload["days"]]
    drivers = [_driver_adapter.validate_python(item) for item in payload.get("drivers", [])]
    return ForecastResponse(
        user_id=user_id,
        horizon_days=body.horizon_days,
        generated_at=datetime.now(timezone.utc),
        generated_from=payload["generated_from"],
        net_source=payload.get("net_source", "model"),
        days=days,
        pressure_days=payload["pressure_days"],
        opening_balance_bdt=payload.get("opening_balance_bdt"),
        safety_buffer_bdt=payload.get("safety_buffer_bdt"),
        safe_to_spend=payload.get("safe_to_spend"),
        range=payload.get("range"),
        month_end_lift_pct=payload.get("month_end_lift_pct", 0.0),
        drivers=drivers,
        metrics=payload["metrics"],
        provenance=payload["provenance"],
    )


