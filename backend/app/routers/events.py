"""Events API router."""

from typing import Annotated, Any

from fastapi import APIRouter, Body, Depends, Response, status
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin
from app.core.exceptions import InvalidSeatCountError
from app.models.user import User
from app.schemas.booking import (
    BookingEnvelopeResponse,
    BookingResponse,
    parse_booking_request,
)
from app.schemas.event import (
    AddSeatsRequest,
    EventCreateRequest,
    EventResponse,
    EventUpdateRequest,
    MultiEventResponse,
    SingleEventResponse,
    parse_event_search_params,
)
from app.services.booking_service import book_tickets
from app.services.event_service import (
    add_seats_to_event,
    create_events,
    delete_event,
    list_upcoming_events,
    search_upcoming_events,
    update_event,
)

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get(
    "",
    response_model=MultiEventResponse,
    status_code=status.HTTP_200_OK,
)
def list_events_endpoint(
    _current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> MultiEventResponse:
    """List all upcoming events ordered soonest first (Authenticated users)."""
    events = list_upcoming_events(db=db)
    return MultiEventResponse(
        events=[EventResponse.model_validate(event) for event in events]
    )


@router.get(
    "/search",
    response_model=MultiEventResponse,
    status_code=status.HTTP_200_OK,
)
def search_events_endpoint(
    _current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    startDate: str | None = None,
    endDate: str | None = None,
    minPrice: str | None = None,
    maxPrice: str | None = None,
) -> MultiEventResponse:
    """Search upcoming events by name, venue, category, date range, or price range."""
    raw_params: dict[str, object] = {
        k: v
        for k, v in {
            "name": name,
            "venue": venue,
            "category": category,
            "startDate": startDate,
            "endDate": endDate,
            "minPrice": minPrice,
            "maxPrice": maxPrice,
        }.items()
        if v is not None and v.strip() != ""
    }
    params = parse_event_search_params(raw_params)
    events = search_upcoming_events(db=db, params=params)
    return MultiEventResponse(
        events=[EventResponse.model_validate(event) for event in events]
    )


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


@router.put(
    "/{event_id}",
    response_model=SingleEventResponse,
    status_code=status.HTTP_200_OK,
)
def update_event_endpoint(
    event_id: str,
    payload: EventUpdateRequest,
    _admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> SingleEventResponse:
    """Update an existing event's details (Admin only)."""
    event = update_event(db=db, event_id=event_id, payload=payload)
    return SingleEventResponse(event=EventResponse.model_validate(event))


@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_event_endpoint(
    event_id: str,
    _admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    """Delete an existing event (Admin only)."""
    delete_event(db=db, event_id=event_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{event_id}/add-seats",
    response_model=SingleEventResponse,
    status_code=status.HTTP_200_OK,
)
def add_seats_endpoint(
    event_id: str,
    _admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    raw_payload: Annotated[Any, Body()] = None,
) -> SingleEventResponse:
    """Add seats to an existing event (Admin only)."""
    try:
        payload = AddSeatsRequest.model_validate(raw_payload)
    except ValidationError as exc:
        raise InvalidSeatCountError() from exc

    event = add_seats_to_event(db=db, event_id=event_id, seats=payload.seats)
    return SingleEventResponse(event=EventResponse.model_validate(event))


@router.post(
    "/{event_id}/book",
    response_model=BookingEnvelopeResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event_tickets_endpoint(
    event_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    raw_payload: Annotated[Any, Body()] = None,
) -> BookingEnvelopeResponse:
    """Book one or more tickets for an upcoming event (Authenticated users)."""
    payload = parse_booking_request(raw_payload)
    booking = book_tickets(
        db=db,
        user_id=current_user.id,
        event_id=event_id,
        payload=payload,
    )
    return BookingEnvelopeResponse(booking=BookingResponse.model_validate(booking))
