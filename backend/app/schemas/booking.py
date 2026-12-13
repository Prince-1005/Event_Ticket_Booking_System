"""Pydantic request and response schemas for ticket booking endpoints."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, ValidationError

from app.core.exceptions import AppError, InvalidTicketCountError, strip_pydantic_prefix
from app.core.validators import parse_decimal_amount
from app.schemas.event import EventResponse, JsonDecimal, PositiveSeats


def _parse_strict_bool(value: object) -> bool:
    """Require an actual JSON boolean without string/integer coercion."""
    if not isinstance(value, bool):
        raise ValueError("paymentConfirmed must be a boolean")
    return value


def _parse_non_negative_amount(value: object) -> Decimal:
    """Validate paidAmount as a finite non-boolean number >= 0."""
    return parse_decimal_amount(value, allow_zero=True, label="paidAmount")


StrictBoolean = Annotated[bool, BeforeValidator(_parse_strict_bool)]
NonNegativeAmount = Annotated[Decimal, BeforeValidator(_parse_non_negative_amount)]


class _TicketCountOnly(BaseModel):
    """Internal helper schema to isolate INVALID_TICKET_COUNT errors."""

    tickets: PositiveSeats


class BookingCreateRequest(BaseModel):
    """Payload for booking tickets in an event."""

    tickets: PositiveSeats
    paymentConfirmed: StrictBoolean = True
    paidAmount: NonNegativeAmount | None = None


def parse_booking_request(raw_payload: object) -> BookingCreateRequest:
    """Validate raw JSON payload, distinguishing INVALID_TICKET_COUNT from VALIDATION_ERROR."""
    if not isinstance(raw_payload, dict):
        raise InvalidTicketCountError()

    try:
        _TicketCountOnly.model_validate({"tickets": raw_payload.get("tickets")})
    except ValidationError as exc:
        raise InvalidTicketCountError() from exc

    try:
        return BookingCreateRequest.model_validate(raw_payload)
    except ValidationError as exc:
        first_msg = exc.errors()[0].get("msg", "Invalid booking payment details")
        raise AppError(
            status_code=400,
            code="VALIDATION_ERROR",
            message=strip_pydantic_prefix(str(first_msg)),
        ) from exc


class BookingResponse(BaseModel):
    """Public booking representation."""

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: str
    userId: str = Field(validation_alias="user_id")
    eventId: str = Field(validation_alias="event_id")
    tickets: int
    totalPrice: JsonDecimal = Field(validation_alias="total_price")
    bookedAt: datetime = Field(validation_alias="booked_at")
    status: str
    cancelledAt: datetime | None = Field(default=None, validation_alias="cancelled_at")


class BookingEnvelopeResponse(BaseModel):
    """Response wrapper for a single booking."""

    booking: BookingResponse


class BookingWithEventResponse(BookingResponse):
    """Booking representation enriched with its associated event details."""

    event: EventResponse


class MyBookingsResponse(BaseModel):
    """Response wrapper for the logged-in user's booking history."""

    bookings: list[BookingWithEventResponse]
