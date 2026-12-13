"""Bookings API router."""

from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.booking import (
    BookingEnvelopeResponse,
    BookingResponse,
    BookingWithEventResponse,
    MyBookingsResponse,
)
from app.services.booking_service import cancel_booking, list_user_bookings

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


@router.get(
    "/me",
    response_model=MyBookingsResponse,
    status_code=status.HTTP_200_OK,
)
def get_my_bookings(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> MyBookingsResponse:
    """List all bookings made by the currently authenticated user."""
    bookings = list_user_bookings(db=db, user_id=current_user.id)
    return MyBookingsResponse(
        bookings=[BookingWithEventResponse.model_validate(b) for b in bookings]
    )


@router.post(
    "/{booking_id}/cancel",
    response_model=BookingEnvelopeResponse,
    status_code=status.HTTP_200_OK,
)
def cancel_booking_endpoint(
    booking_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> BookingEnvelopeResponse:
    """Cancel an upcoming booking owned by the authenticated user."""
    booking = cancel_booking(db=db, user_id=current_user.id, booking_id=booking_id)
    return BookingEnvelopeResponse(booking=BookingResponse.model_validate(booking))
