"""Standardized domain exceptions and FastAPI exception handlers."""

from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


class AppError(Exception):
    """Domain-level HTTP error conforming to the SPEC error envelope."""

    def __init__(
        self,
        *,
        status_code: int,
        code: str,
        message: str,
        details: Any = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details if details is not None else {}


class DuplicateEmailError(AppError):
    """Raised when registering with an email that is already in use."""

    def __init__(self, message: str = "A user with this email is already registered") -> None:
        super().__init__(
            status_code=status.HTTP_409_CONFLICT,
            code="DUPLICATE_EMAIL",
            message=message,
        )


class InvalidCredentialsError(AppError):
    """Raised when login email or password does not match any account."""

    def __init__(self, message: str = "Invalid email or password") -> None:
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
            message=message,
        )


class UnauthorizedError(AppError):
    """Raised when authentication credentials are missing, malformed, or expired."""

    def __init__(self, message: str = "Invalid or missing authentication credentials") -> None:
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message=message,
        )


class ForbiddenError(AppError):
    """Raised when an authenticated user lacks required permissions."""

    def __init__(self, message: str = "You do not have permission to perform this action") -> None:
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN",
            message=message,
        )


class DuplicateEventCodeError(AppError):
    """Raised when creating or updating an event with an existing eventCode."""

    def __init__(self, message: str = "An event with this eventCode already exists") -> None:
        super().__init__(
            status_code=status.HTTP_409_CONFLICT,
            code="DUPLICATE_EVENT_CODE",
            message=message,
        )


class EventNotFoundError(AppError):
    """Raised when the requested event ID does not exist."""

    def __init__(self, message: str = "Event not found") -> None:
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            code="EVENT_NOT_FOUND",
            message=message,
        )


class InvalidSeatCountError(AppError):
    """Raised when add-seats receives a non-integer or < 1 seat count."""

    def __init__(
        self, message: str = "Seats must be a whole number of at least 1"
    ) -> None:
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_SEAT_COUNT",
            message=message,
        )


class InvalidTicketCountError(AppError):
    """Raised when booking tickets count is not a whole number of at least 1."""

    def __init__(
        self, message: str = "Tickets must be a whole number of at least 1"
    ) -> None:
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_TICKET_COUNT",
            message=message,
        )


class PaymentRequiredError(AppError):
    """Raised when payment confirmation is declined or paid amount is insufficient."""

    def __init__(
        self, message: str = "Payment is required to confirm this booking"
    ) -> None:
        super().__init__(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            code="PAYMENT_REQUIRED",
            message=message,
        )


class InsufficientSeatsError(AppError):
    """Raised when requested tickets exceed available seats."""

    def __init__(
        self, message: str = "Not enough seats available for this event"
    ) -> None:
        super().__init__(
            status_code=status.HTTP_409_CONFLICT,
            code="INSUFFICIENT_SEATS",
            message=message,
        )


class PastEventNotBookableError(AppError):
    """Raised when attempting to book tickets for an event that has already started."""

    def __init__(
        self, message: str = "Cannot book tickets for a past event"
    ) -> None:
        super().__init__(
            status_code=status.HTTP_409_CONFLICT,
            code="PAST_EVENT_NOT_BOOKABLE",
            message=message,
        )


def build_error_payload(code: str, message: str, details: Any = None) -> dict[str, Any]:
    """Build the standardized JSON error response envelope."""
    return {
        "error": {
            "code": code,
            "message": message,
            "details": details if details is not None else {},
        }
    }


def _strip_pydantic_prefix(msg: str) -> str:
    """Remove Pydantic's 'Value error, ' prefix for cleaner API error messages."""
    prefix = "Value error, "
    return msg[len(prefix) :] if msg.startswith(prefix) else msg


def register_exception_handlers(app: FastAPI) -> None:
    """Attach global error handlers to the FastAPI application."""

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=build_error_payload(exc.code, exc.message, exc.details),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        errors = exc.errors()
        first_msg = (
            _strip_pydantic_prefix(str(errors[0].get("msg", "Invalid request payload")))
            if errors
            else "Invalid request payload"
        )
        clean_errors = [
            {
                "loc": list(err.get("loc", ())),
                "msg": _strip_pydantic_prefix(str(err.get("msg", "Invalid value"))),
                "type": err.get("type", "value_error"),
            }
            for err in errors
        ]
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content=build_error_payload(
                code="VALIDATION_ERROR",
                message=first_msg,
                details={"errors": clean_errors},
            ),
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=build_error_payload(
                code=f"HTTP_{exc.status_code}",
                message=str(exc.detail),
            ),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, _exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=build_error_payload(
                code="INTERNAL_ERROR",
                message="An unexpected internal server error occurred",
            ),
        )
