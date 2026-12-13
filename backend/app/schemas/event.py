"""Pydantic request and response schemas for event management endpoints."""

from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    PlainSerializer,
    ValidationError,
    model_validator,
)

from app.core.exceptions import validation_error_to_app_error
from app.core.validators import ensure_utc, parse_decimal_amount, parse_strict_int


def _parse_positive_price(value: object) -> Decimal:
    """Ensure ticketPrice is strictly greater than 0."""
    return parse_decimal_amount(value, allow_zero=False, label="Ticket price")


def _parse_positive_seats(value: object) -> int:
    """Ensure seatsAvailable on creation / add-seats is a strict whole integer >= 1."""
    return parse_strict_int(value, minimum=1, label="Seats")


def _parse_non_negative_seats(value: object) -> int:
    """Ensure seatsAvailable on update is a strict whole integer >= 0."""
    return parse_strict_int(value, minimum=0, label="Seats available")


def _strip_non_empty(value: str) -> str:
    """Trim whitespace and reject blank strings."""
    trimmed = value.strip()
    if not trimmed:
        raise ValueError("Field must not be empty")
    return trimmed


def _validate_future_dates(dates: list[datetime]) -> list[datetime]:
    """Normalize dates to UTC and verify all are strictly future and unique."""
    now = datetime.now(UTC)
    normalized = [ensure_utc(dt) for dt in dates]
    if any(dt <= now for dt in normalized):
        raise ValueError("All event dates and times must be in the future")
    if len(set(normalized)) != len(normalized):
        raise ValueError("Duplicate dates and times are not allowed")
    return normalized


RequiredText = Annotated[str, AfterValidator(_strip_non_empty)]
NormalizedEventCode = Annotated[str, AfterValidator(lambda v: _strip_non_empty(v).upper())]
NormalizedCategory = Annotated[str, AfterValidator(lambda v: _strip_non_empty(v).lower())]
PositivePrice = Annotated[
    Decimal,
    BeforeValidator(_parse_positive_price),
    PlainSerializer(float, return_type=float, when_used="json"),
]
PositiveSeats = Annotated[int, BeforeValidator(_parse_positive_seats)]
NonNegativeSeats = Annotated[int, BeforeValidator(_parse_non_negative_seats)]
JsonDecimal = Annotated[
    Decimal,
    PlainSerializer(float, return_type=float, when_used="json"),
]


class EventCreateRequest(BaseModel):
    """Payload for creating a single-date or multi-date event."""

    eventCode: NormalizedEventCode
    name: RequiredText
    venue: RequiredText
    category: NormalizedCategory
    dateTime: datetime | None = None
    dateTimes: list[datetime] | None = None
    ticketPrice: PositivePrice
    seatsAvailable: PositiveSeats

    @model_validator(mode="after")
    def validate_dates(self) -> "EventCreateRequest":
        """Validate either dateTime or non-empty dateTimes with unique future dates."""
        if self.dateTime is not None and self.dateTimes is not None:
            raise ValueError("Provide either dateTime or dateTimes, not both")

        if self.dateTime is not None:
            self.dateTime = _validate_future_dates([self.dateTime])[0]
            return self

        if not self.dateTimes:
            raise ValueError("At least one future date and time must be selected")

        self.dateTimes = _validate_future_dates(self.dateTimes)
        return self


class EventUpdateRequest(BaseModel):
    """Payload for partially or fully updating an existing event."""

    eventCode: NormalizedEventCode | None = None
    name: RequiredText | None = None
    venue: RequiredText | None = None
    category: NormalizedCategory | None = None
    dateTime: datetime | None = None
    ticketPrice: PositivePrice | None = None
    seatsAvailable: NonNegativeSeats | None = None

    @model_validator(mode="after")
    def validate_non_empty_and_non_null_updates(self) -> "EventUpdateRequest":
        """Ensure at least one field is provided and explicitly passed fields are non-null."""
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided to update")

        for field_name in self.model_fields_set:
            if getattr(self, field_name) is None:
                raise ValueError(f"{field_name} must not be null")

        if self.dateTime is not None:
            self.dateTime = _validate_future_dates([self.dateTime])[0]

        return self


class AddSeatsRequest(BaseModel):
    """Payload for adding seats to an existing event."""

    seats: PositiveSeats


def _blank_str_to_none(value: object) -> object:
    """Convert blank/whitespace strings to None for optional query filters."""
    if isinstance(value, str) and not value.strip():
        return None
    return value


def _parse_non_negative_price(value: object) -> Decimal:
    """Ensure search price bounds are finite non-negative numbers."""
    return parse_decimal_amount(value, allow_zero=True, label="Price filter")


def _parse_search_boundary(raw: str, *, end_of_day: bool) -> datetime:
    """Parse YYYY-MM-DD or ISO-8601 timestamp into an inclusive UTC boundary."""
    trimmed = raw.strip()
    if len(trimmed) == 10:
        parsed_date = date.fromisoformat(trimmed)
        if end_of_day:
            return datetime(
                parsed_date.year, parsed_date.month, parsed_date.day, 23, 59, 59, 999999, tzinfo=UTC
            )
        return datetime(
            parsed_date.year, parsed_date.month, parsed_date.day, 0, 0, 0, 0, tzinfo=UTC
        )
    return ensure_utc(datetime.fromisoformat(trimmed))


NonNegativePrice = Annotated[Decimal, BeforeValidator(_parse_non_negative_price)]
OptionalSearchPrice = Annotated[NonNegativePrice | None, BeforeValidator(_blank_str_to_none)]


class EventSearchParams(BaseModel):
    """Validated query parameters for searching upcoming events."""

    name: str | None = None
    venue: str | None = None
    category: str | None = None
    startDate: str | None = None
    endDate: str | None = None
    minPrice: OptionalSearchPrice = None
    maxPrice: OptionalSearchPrice = None

    start_dt: datetime | None = Field(default=None, exclude=True)
    end_dt: datetime | None = Field(default=None, exclude=True)

    @model_validator(mode="after")
    def validate_ranges(self) -> "EventSearchParams":
        """Normalize text filters, parse date bounds, and validate price/date ranges."""
        if self.name is not None:
            self.name = self.name.strip() or None
        if self.venue is not None:
            self.venue = self.venue.strip() or None
        if self.category is not None:
            self.category = self.category.strip().lower() or None

        if self.startDate is not None and self.startDate.strip():
            try:
                self.start_dt = _parse_search_boundary(self.startDate, end_of_day=False)
            except ValueError as exc:
                raise ValueError("Invalid startDate format") from exc
        if self.endDate is not None and self.endDate.strip():
            try:
                self.end_dt = _parse_search_boundary(self.endDate, end_of_day=True)
            except ValueError as exc:
                raise ValueError("Invalid endDate format") from exc

        if self.start_dt is not None and self.end_dt is not None and self.start_dt > self.end_dt:
            raise ValueError("startDate cannot be after endDate")
        if (
            self.minPrice is not None
            and self.maxPrice is not None
            and self.minPrice > self.maxPrice
        ):
            raise ValueError("minPrice cannot exceed maxPrice")

        return self


def parse_event_search_params(raw_params: dict[str, object]) -> EventSearchParams:
    """Parse and validate search query parameters, raising 400 VALIDATION_ERROR on failure."""
    try:
        return EventSearchParams.model_validate(raw_params)
    except ValidationError as exc:
        raise validation_error_to_app_error(exc, "Invalid search query parameters") from exc


class EventResponse(BaseModel):
    """Public event representation."""

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: str
    eventCode: str = Field(validation_alias="event_code")
    name: str
    venue: str
    category: str
    dateTime: datetime = Field(validation_alias="date_time")
    ticketPrice: JsonDecimal = Field(validation_alias="ticket_price")
    seatsAvailable: int = Field(validation_alias="seats_available")
    createdAt: datetime = Field(validation_alias="created_at")
    updatedAt: datetime = Field(validation_alias="updated_at")


class SingleEventResponse(BaseModel):
    """Response wrapper when creating or updating a single event."""

    event: EventResponse


class MultiEventResponse(BaseModel):
    """Response wrapper when creating multi-date events."""

    events: list[EventResponse]
