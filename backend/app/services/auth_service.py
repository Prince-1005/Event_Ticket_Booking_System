"""Business logic for user authentication and registration."""

from functools import lru_cache

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import DuplicateEmailError, InvalidCredentialsError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest


@lru_cache(maxsize=1)
def _get_dummy_password_hash() -> str:
    """Provide a cached Argon2id hash so unknown-email logins run in constant time."""
    return hash_password("constant-time-dummy-password-!2026")


def register_user(db: Session, payload: RegisterRequest) -> User:
    """Create and persist a new standard user account.

    Public registration always assigns the 'user' role to prevent privilege escalation.
    Raises DuplicateEmailError if the normalized email already exists.
    """
    normalized_email = str(payload.email)

    existing_user = db.scalar(select(User).where(User.email == normalized_email))
    if existing_user is not None:
        raise DuplicateEmailError()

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
        raise DuplicateEmailError() from exc

    db.refresh(user)
    return user


def authenticate_user(db: Session, payload: LoginRequest) -> tuple[User, str]:
    """Authenticate user credentials and issue a signed JWT access token."""
    normalized_email = str(payload.email)
    user = db.scalar(select(User).where(User.email == normalized_email))
    candidate_hash = user.password_hash if user is not None else _get_dummy_password_hash()
    password_matches = verify_password(payload.password, candidate_hash)

    if user is None or not password_matches:
        raise InvalidCredentialsError()

    token = create_access_token(subject=user.id, role=user.role)
    return user, token
