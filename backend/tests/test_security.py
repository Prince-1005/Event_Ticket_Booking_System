"""Unit tests for password hashing and verification utilities."""

from app.core.security import hash_password, verify_password


def test_hash_password_returns_non_plaintext_argon2_hash() -> None:
    """Hashed password uses Argon2id and never equals plaintext."""
    plain = "FSAfweiub$242398y"
    hashed = hash_password(plain)

    assert hashed != plain
    assert hashed.startswith("$argon2")
    assert verify_password(plain, hashed) is True
    assert verify_password("WrongPass$123", hashed) is False
