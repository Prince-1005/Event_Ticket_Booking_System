"""Business logic for user authentication and registration."""

from fastapi import status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.core.security import hash_password
from app.models.user import User
from app.schemas.auth import RegisterRequest


def register_user(db: Session, payload: RegisterRequest) -> User:
    """Create and persist a new standard user account.

    Public registration always assigns the 'user' role to prevent privilege escalation.
    Raises AppError(409 DUPLICATE_EMAIL) if the normalized email already exists.
    """
    normalized_email = str(payload.email).strip().lower()

    existing_user = db.scalar(select(User).where(User.email == normalized_email))
    if existing_user is not None:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="DUPLICATE_EMAIL",
            message="A user with this email is already registered",
        )

    user = User(
        name=payload.name,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        role="user",
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="DUPLICATE_EMAIL",
            message="A user with this email is already registered",
        ) from exc

    db.refresh(user)
    return user
