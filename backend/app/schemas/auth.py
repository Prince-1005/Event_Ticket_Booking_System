"""Pydantic request and response schemas for authentication endpoints."""

from collections.abc import Callable
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

_PASSWORD_RULES: tuple[tuple[Callable[[str], bool], str], ...] = (
    (lambda pw: len(pw) >= 8, "Password must be at least 8 characters long"),
    (
        lambda pw: any(ch.isupper() for ch in pw),
        "Password must include at least one uppercase letter",
    ),
    (
        lambda pw: any(ch.islower() for ch in pw),
        "Password must include at least one lowercase letter",
    ),
    (lambda pw: any(ch.isdigit() for ch in pw), "Password must include at least one digit"),
    (
        lambda pw: any(not ch.isalnum() and not ch.isspace() for ch in pw),
        "Password must include at least one special character",
    ),
)


def validate_password_policy(password: str) -> str:
    """Enforce BR-8 password complexity requirements."""
    for predicate, message in _PASSWORD_RULES:
        if not predicate(password):
            raise ValueError(message)
    return password


def _normalize_email_value(value: object) -> object:
    """Trim whitespace and normalize email string to lowercase before EmailStr validation."""
    if isinstance(value, str):
        return value.strip().lower()
    return value


class RegisterRequest(BaseModel):
    """Payload for registering a new user account."""

    name: str
    email: EmailStr
    password: str
    role: str | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        """Trim name and ensure it is non-empty."""
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("Name must not be empty")
        return trimmed

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        """Normalize email before format validation."""
        return _normalize_email_value(value)

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, value: str) -> str:
        """Validate password against BR-8 strength rules."""
        return validate_password_policy(value)


class LoginRequest(BaseModel):
    """Payload for authenticating an existing user."""

    email: EmailStr
    password: str

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        """Normalize email before format validation."""
        return _normalize_email_value(value)

    @field_validator("password")
    @classmethod
    def validate_non_empty_password(cls, value: str) -> str:
        """Ensure a non-empty password string was supplied."""
        if not value.strip():
            raise ValueError("Password must not be empty")
        return value


class UserResponse(BaseModel):
    """Public user representation (never includes passwordHash)."""

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: str
    name: str
    email: str
    role: str
    createdAt: datetime = Field(validation_alias="created_at")


class RegisterResponse(BaseModel):
    """Response payload returned on successful user registration."""

    user: UserResponse


class LoginResponse(BaseModel):
    """Response payload returned on successful login."""

    token: str
    user: UserResponse
