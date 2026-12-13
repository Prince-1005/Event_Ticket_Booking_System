"""Unit tests for password hashing and JWT security utilities."""

import pytest

from app.core.exceptions import UnauthorizedError
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_hash_password_returns_non_plaintext_argon2_hash() -> None:
    """Hashed password uses Argon2id and never equals plaintext."""
    plain = "FSAfweiub$242398y"
    hashed = hash_password(plain)

    assert hashed != plain
    assert hashed.startswith("$argon2")
    assert verify_password(plain, hashed) is True
    assert verify_password("WrongPass$123", hashed) is False


def test_verify_password_handles_corrupted_hash_safely() -> None:
    """Malformed or unrecognized stored hashes return False instead of raising."""
    assert verify_password("FSAfweiub$242398y", "not-a-valid-argon2-hash") is False


def test_decode_access_token_rejects_empty_subject() -> None:
    """JWT with blank subject claim raises UnauthorizedError."""
    blank_sub_token = create_access_token(subject="   ", role="user")

    with pytest.raises(UnauthorizedError):
        decode_access_token(blank_sub_token)
