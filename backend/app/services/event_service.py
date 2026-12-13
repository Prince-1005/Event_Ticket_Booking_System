"""Business logic for event management."""

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import DuplicateEventCodeError
from app.models.event import Event
from app.schemas.event import EventCreateRequest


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
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DuplicateEventCodeError() from exc

    for event in events:
        db.refresh(event)
    return events
