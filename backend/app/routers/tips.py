"""Tips endpoint: ``GET /tips``.

Returns the curated tips this user's own numbers trigger, each with the reason
it was picked. Separate from ``/chat-explain`` so a screen can act on one tip
(try it, hide it) by its id instead of parsing a chat answer.
"""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from ..config import Settings, get_settings
from ..deps import CurrentUser
from ..schemas import Tip, TipsResponse
from ..services import explain_service

router = APIRouter(tags=["tips"])


@router.get("/tips", response_model=TipsResponse, summary="Tips chosen from this user's own behaviour")
def get_tips(
    user_id: CurrentUser,
    settings: Annotated[Settings, Depends(get_settings)],
    limit: Annotated[int, Query(ge=1, le=10)] = 6,
) -> TipsResponse:
    """The most relevant tips first; an empty list means nothing was triggered."""
    if not settings.feature_tips:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="tips are switched off (FEATURE_TIPS=0)",
        )
    tips = explain_service.tips_context(user_id, db_path=settings.db_path, limit=limit)
    return TipsResponse(
        user_id=user_id,
        tips=[
            Tip(
                id=tip["id"],
                title_en=tip["title"],
                title_bn=tip["title_bn"],
                body_en=tip["body"],
                body_bn=tip["body_bn"],
                reason_en=tip["trigger_en"],
                reason_bn=tip["trigger_bn"],
            )
            for tip in tips
        ],
    )
