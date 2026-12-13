"""Business logic for ticket booking and seat reservation."""

from datetime import UTC
from decimal import ROUND_HALF_UP, Decimal
from typing import Any, cast

from sqlalchemy import CursorResult, select, update
from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.core.exceptions import (
    EventNotFoundError,
    InsufficientSeatsError,
    PastEventNotBookableError,
    PaymentRequiredError,
)
from app.models.booking import Booking
from app.models.event import Event
from app.schemas.booking import BookingCreateRequest


def _ensure_utc(dt: Any) -> Any:
    """Attach UTC tzinfo when dialect (e.g., SQLite) returns naive datetime."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def book_tickets(
    db: Session,
    *,
    user_id: str,
    event_id: str,
    payload: BookingCreateRequest,
) -> Booking:
    """Validate event timing, payment, and reserve seats atomically for a user."""
    event = db.scalar(select(Event).where(Event.id == event_id))
    if event is None:
        raise EventNotFoundError()

    if _ensure_utc(event.date_time) <= utc_now():
        raise PastEventNotBookableError()

    total_price = (Decimal(str(event.ticket_price)) * payload.tickets).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )

    if not payload.paymentConfirmed:
        raise PaymentRequiredError("Payment confirmation is required to complete booking")
    if payload.paidAmount is not None and payload.paidAmount < total_price:
        raise PaymentRequiredError("Paid amount is less than total ticket price")

    result = cast(
        CursorResult[Any],
        db.execute(
            update(Event)
            .where(Event.id == event_id, Event.seats_available >= payload.tickets)
            .values(
                seats_available=Event.seats_available - payload.tickets,
                updated_at=utc_now(),
            )
        ),
    )
    if result.rowcount == 0:
        db.rollback()
        raise InsufficientSeatsError()

    booking = Booking(
        user_id=user_id,
        event_id=event_id,
        tickets=payload.tickets,
        total_price=total_price,
        booked_at=utc_now(),
        status="confirmed",
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking
