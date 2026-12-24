"""Recent-activity endpoint: ``GET /overview``.

The home screen's ledger. The numbers are the same aggregates the assistant
quotes when asked "what happened with my money", from
:func:`backend.app.services.explain_service.transactions_context`, so the screen
and the chat cannot disagree.
"""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from ..config import Settings, get_settings
from ..deps import CurrentUser
from ..schemas import OverviewResponse
from ..services import explain_service

router = APIRouter(tags=["overview"])


@router.get("/overview", response_model=OverviewResponse, summary="Totals of the last 30 days")
def get_overview(
    user_id: CurrentUser,
    settings: Annotated[Settings, Depends(get_settings)],
) -> OverviewResponse:
    """What came in, what went out and what is left, from the caller's own ledger."""
    summary = explain_service.transactions_context(settings.db_path, user_id)
    if not summary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="no transactions yet")
    return OverviewResponse(
        user_id=user_id,
        window_days=summary["window_days"],
        until=summary["until"],
        transactions=summary["count"],
        inflow_bdt=summary["inflow_bdt"],
        outflow_bdt=summary["outflow_bdt"],
        fee_bdt=summary["fee_bdt"],
        left_over_bdt=round(summary["inflow_bdt"] - summary["outflow_bdt"] - summary["fee_bdt"], 2),
        balance_bdt=summary["balance_bdt"],
        top_categories=summary["top_categories"],
    )
