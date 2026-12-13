"""Events API router."""

from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_admin
from app.models.user import User
from app.schemas.event import (
    EventCreateRequest,
    EventResponse,
    MultiEventResponse,
    SingleEventResponse,
)
from app.services.event_service import create_events

router = APIRouter(prefix="/api/events", tags=["events"])


@router.post(
    "",
    response_model=SingleEventResponse | MultiEventResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_event(
    payload: EventCreateRequest,
    _admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> SingleEventResponse | MultiEventResponse:
    """Create one event (single dateTime) or multiple events (dateTimes) as an admin."""
    events = create_events(db=db, payload=payload)
    if payload.dateTimes is not None:
        return MultiEventResponse(
            events=[EventResponse.model_validate(event) for event in events]
        )
    return SingleEventResponse(event=EventResponse.model_validate(events[0]))
