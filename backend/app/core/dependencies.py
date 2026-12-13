"""FastAPI authentication and authorization dependencies."""

from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.models.user import User

_bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    """Validate Bearer JWT and return the authenticated User from the database."""
    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or not credentials.credentials.strip()
    ):
        raise UnauthorizedError("Authentication credentials were not provided")

    claims = decode_access_token(credentials.credentials)
    user = db.scalar(select(User).where(User.id == str(claims["sub"])))
    if user is None:
        raise UnauthorizedError("Authenticated user no longer exists")
    return user


def require_admin(current_user: Annotated[User, Depends(get_current_user)]) -> User:
    """Ensure the authenticated user has admin privileges."""
    if current_user.role != "admin":
        raise ForbiddenError("Admin privileges are required")
    return current_user
