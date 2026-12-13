"""Business logic for ticket booking, listing, and cancellation."""

from decimal import ROUND_HALF_UP, Decimal
from typing import Any, cast

from sqlalchemy import CursorResult, select, update
from sqlalchemy.orm import Session, joinedload

from app.core.database import utc_now
from app.core.exceptions import (
    BookingAlreadyCancelledError,
    BookingNotFoundError,
    BookingOwnershipError,
    EventAlreadyStartedError,
    EventNotFoundError,
    InsufficientSeatsError,
    PastEventNotBookableError,
    PaymentRequiredError,
)
from app.core.validators import ensure_utc
from app.models.booking import Booking
from app.models.event import Event
from app.schemas.booking import BookingCreateRequest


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

    if ensure_utc(event.date_time) <= utc_now():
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


def list_user_bookings(db: Session, *, user_id: str) -> list[Booking]:
    """Return all bookings belonging to user_id, newest first, with event details."""
    stmt = (
        select(Booking)
        .options(joinedload(Booking.event))
        .where(Booking.user_id == user_id)
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    return list(db.scalars(stmt).unique().all())


def cancel_booking(db: Session, *, user_id: str, booking_id: str) -> Booking:
    """Cancel an active booking before event start and atomically restore seats."""
    booking = db.scalar(
        select(Booking).options(joinedload(Booking.event)).where(Booking.id == booking_id)
    )
    if booking is None:
        raise BookingNotFoundError()

    if booking.user_id != user_id:
        raise BookingOwnershipError()

    if booking.status == "cancelled":
        raise BookingAlreadyCancelledError()

    now = utc_now()
    if ensure_utc(booking.event.date_time) <= now:
        raise EventAlreadyStartedError()

    cancel_result = cast(
        CursorResult[Any],
        db.execute(
            update(Booking)
            .where(Booking.id == booking_id, Booking.status == "confirmed")
            .values(status="cancelled", cancelled_at=now)
        ),
    )
    if cancel_result.rowcount == 0:
        db.rollback()
        raise BookingAlreadyCancelledError()

    db.execute(
        update(Event)
        .where(Event.id == booking.event_id)
        .values(seats_available=Event.seats_available + booking.tickets, updated_at=now)
    )
    db.commit()
    db.refresh(booking)
    return booking
