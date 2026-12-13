"""Business logic for event management."""

from datetime import datetime
from typing import Any, cast

from sqlalchemy import CursorResult, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.core.exceptions import DuplicateEventCodeError, EventNotFoundError
from app.models.event import Event
from app.schemas.event import EventCreateRequest, EventUpdateRequest

_UPDATE_FIELD_TO_COLUMN: dict[str, str] = {
    "eventCode": "event_code",
    "name": "name",
    "venue": "venue",
    "category": "category",
    "dateTime": "date_time",
    "ticketPrice": "ticket_price",
    "seatsAvailable": "seats_available",
}


def _build_code_date_pairs(payload: EventCreateRequest) -> list[tuple[str, datetime]]:
    """Expand single or multi-date event payload into unique (eventCode, dateTime) pairs."""
    if payload.dateTime is not None:
        return [(payload.eventCode, payload.dateTime)]

    assert payload.dateTimes is not None
    if len(payload.dateTimes) == 1:
        return [(payload.eventCode, payload.dateTimes[0])]
    return [
        (f"{payload.eventCode}-{idx}", dt)
        for idx, dt in enumerate(payload.dateTimes, start=1)
    ]


def _get_event_or_404(db: Session, event_id: str) -> Event:
    """Fetch an event by ID or raise EventNotFoundError."""
    event = db.scalar(select(Event).where(Event.id == event_id))
    if event is None:
        raise EventNotFoundError()
    return event


def _commit_with_unique_code_guard(db: Session) -> None:
    """Commit transaction and map unique-code IntegrityError to DuplicateEventCodeError."""
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DuplicateEventCodeError() from exc


def create_events(db: Session, payload: EventCreateRequest) -> list[Event]:
    """Create and atomically persist one or more events for an admin user."""
    pairs = _build_code_date_pairs(payload)
    target_codes = [code for code, _ in pairs]

    existing_code = db.scalar(
        select(Event.event_code).where(Event.event_code.in_(target_codes))
    )
    if existing_code is not None:
        raise DuplicateEventCodeError()

    events = [
        Event(
            event_code=code,
            name=payload.name,
            venue=payload.venue,
            category=payload.category,
            date_time=dt,
            ticket_price=payload.ticketPrice,
            seats_available=payload.seatsAvailable,
        )
        for code, dt in pairs
    ]
    db.add_all(events)
    _commit_with_unique_code_guard(db)

    for event in events:
        db.refresh(event)
    return events


def update_event(db: Session, event_id: str, payload: EventUpdateRequest) -> Event:
    """Update an existing event's details while enforcing unique eventCode."""
    event = _get_event_or_404(db, event_id)
    updates = payload.model_dump(exclude_unset=True)

    new_code = updates.get("eventCode")
    if new_code is not None and new_code != event.event_code:
        colliding = db.scalar(
            select(Event.id).where(Event.event_code == new_code, Event.id != event_id)
        )
        if colliding is not None:
            raise DuplicateEventCodeError()

    for schema_field, value in updates.items():
        setattr(event, _UPDATE_FIELD_TO_COLUMN[schema_field], value)
    event.updated_at = utc_now()

    _commit_with_unique_code_guard(db)
    db.refresh(event)
    return event


def delete_event(db: Session, event_id: str) -> None:
    """Delete an event by ID, raising EventNotFoundError if absent."""
    event = _get_event_or_404(db, event_id)
    db.delete(event)
    db.commit()


def add_seats_to_event(db: Session, event_id: str, seats: int) -> Event:
    """Atomically increment an event's available seats by a positive integer."""
    result = cast(
        CursorResult[Any],
        db.execute(
            update(Event)
            .where(Event.id == event_id)
            .values(seats_available=Event.seats_available + seats, updated_at=utc_now())
        ),
    )
    if result.rowcount == 0:
        db.rollback()
        raise EventNotFoundError()

    db.commit()
    return _get_event_or_404(db, event_id)
