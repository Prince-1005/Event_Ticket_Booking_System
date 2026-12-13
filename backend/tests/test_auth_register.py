"""TDD tests for Task 1: User Registration (POST /api/auth/register)."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

import app.core.database as db_module
from app.core.security import verify_password
from app.main import app
from app.models.user import User


@pytest.fixture()
def client() -> Iterator[TestClient]:
    """Provide a FastAPI test client with isolated test state."""
    with TestClient(app) as test_client:
        yield test_client


class TestUserRegistrationValid:
    """Valid user registration scenarios."""

    def test_register_valid_user_prashant(self, client: TestClient) -> None:
        """Case 1: Valid name, email, strong password, and role 'User' succeeds with 201."""
        payload = {
            "name": "prashant",
            "email": "prashant@anthropic.com",
            "password": "FSAfweiub$242398y",
            "role": "User",
        }

        response = client.post("/api/auth/register", json=payload)

        assert response.status_code == 201
        body = response.json()
        user = body["user"]
        assert user["id"] is not None
        assert user["name"] == "prashant"
        assert user["email"] == "prashant@anthropic.com"
        assert user["role"] == "user"
        assert "createdAt" in user
        assert "password" not in user
        assert "passwordHash" not in user

    def test_register_defaults_role_to_user_when_omitted(self, client: TestClient) -> None:
        """Omitting role assigns default 'user' role."""
        payload = {
            "name": "ananya",
            "email": "ananya@example.com",
            "password": "StrongPass#2026",
        }

        response = client.post("/api/auth/register", json=payload)

        assert response.status_code == 201
        assert response.json()["user"]["role"] == "user"

    def test_register_normalizes_email_and_trims_name(self, client: TestClient) -> None:
        """Email is stored lowercase/trimmed and name is trimmed."""
        payload = {
            "name": "  Rohan Verma  ",
            "email": "  Rohan.Verma@Example.COM  ",
            "password": "ValidPass!99",
        }

        response = client.post("/api/auth/register", json=payload)

        assert response.status_code == 201
        user = response.json()["user"]
        assert user["name"] == "Rohan Verma"
        assert user["email"] == "rohan.verma@example.com"

    def test_register_prevents_admin_privilege_escalation(self, client: TestClient) -> None:
        """Supplying role='Admin' on public registration must never grant admin role."""
        payload = {
            "name": "security_check",
            "email": "sec@example.com",
            "password": "ValidAdminPass!123",
            "role": "Admin",
        }

        response = client.post("/api/auth/register", json=payload)

        assert response.status_code == 201
        assert response.json()["user"]["role"] == "user"


class TestUserRegistrationInvalidPasswords:
    """Invalid password policy test cases (including specified assessment cases 2-5)."""

    @pytest.mark.parametrize(
        ("name", "email", "password", "role", "reason"),
        [
            (
                "pradip",
                "pradip@nvidia.com",
                "126832489423",
                "User",
                "digits-only password lacks letters and special character",
            ),
            (
                "pramod",
                "pramod@asml.com",
                "",
                "User",
                "empty password is invalid",
            ),
            (
                "prakash",
                "prakash@google.com",
                "@#@$@#$!$#$%&^*&*",
                "Admin",
                "special-chars-only password lacks letters and digits",
            ),
            (
                "pratham",
                "pratham@openai.com",
                "FSAfweiub",
                "Admin",
                "letters-only password lacks digits and special character",
            ),
            (
                "short_pw",
                "short@example.com",
                "Aa1$xyz",
                "User",
                "password shorter than 8 characters is invalid",
            ),
            (
                "no_upper",
                "noupper@example.com",
                "fsafweiub$242398y",
                "User",
                "password without uppercase letter is invalid",
            ),
            (
                "no_lower",
                "nolower@example.com",
                "FSAFWEIUB$242398Y",
                "User",
                "password without lowercase letter is invalid",
            ),
        ],
    )
    def test_register_rejects_weak_or_empty_passwords(
        self,
        client: TestClient,
        name: str,
        email: str,
        password: str,
        role: str,
        reason: str,
    ) -> None:
        """Cases 2-5 & edge cases: Weak/empty passwords return 400 VALIDATION_ERROR."""
        payload = {
            "name": name,
            "email": email,
            "password": password,
            "role": role,
        }

        response = client.post("/api/auth/register", json=payload)

        assert response.status_code == 400, f"Expected 400 because {reason}"
        body = response.json()
        assert body["error"]["code"] == "VALIDATION_ERROR"
        assert body["error"]["message"]
        assert not body["error"]["message"].startswith("Value error, ")


class TestUserRegistrationInvalidFieldsAndDuplicates:
    """Field validation and duplicate email conflict cases."""

    @pytest.mark.parametrize(
        "payload",
        [
            {"name": "", "email": "valid@example.com", "password": "ValidPass!123"},
            {"name": "   ", "email": "valid@example.com", "password": "ValidPass!123"},
            {"name": "Alice", "email": "not-an-email", "password": "ValidPass!123"},
            {"name": "Alice", "email": "alice@", "password": "ValidPass!123"},
            {"email": "missingname@example.com", "password": "ValidPass!123"},
            {"name": "MissingEmail", "password": "ValidPass!123"},
            {"name": "MissingPassword", "email": "missingpw@example.com"},
        ],
    )
    def test_register_rejects_invalid_or_missing_fields(
        self, client: TestClient, payload: dict
    ) -> None:
        """Missing or malformed name/email/password returns 400 VALIDATION_ERROR."""
        response = client.post("/api/auth/register", json=payload)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"

    def test_register_rejects_duplicate_email_case_insensitive(
        self, client: TestClient
    ) -> None:
        """Registering a duplicate email (any case) returns 409 DUPLICATE_EMAIL."""
        first = {
            "name": "prashant",
            "email": "prashant@anthropic.com",
            "password": "FSAfweiub$242398y",
            "role": "User",
        }
        duplicate = {
            "name": "Prashant Clone",
            "email": "PRASHANT@anthropic.com",
            "password": "AnotherValid$123",
            "role": "User",
        }

        res1 = client.post("/api/auth/register", json=first)
        res2 = client.post("/api/auth/register", json=duplicate)

        assert res1.status_code == 201
        assert res2.status_code == 409
        assert res2.json()["error"]["code"] == "DUPLICATE_EMAIL"

    def test_register_persists_hashed_password_in_database(self, client: TestClient) -> None:
        """Persisted user stores an Argon2 password hash rather than plaintext."""
        plain_password = "FSAfweiub$242398y"
        payload = {
            "name": "prashant",
            "email": "prashant@anthropic.com",
            "password": plain_password,
            "role": "User",
        }

        response = client.post("/api/auth/register", json=payload)

        assert response.status_code == 201
        with db_module.SessionLocal() as db:
            db_user = db.scalar(select(User).where(User.email == "prashant@anthropic.com"))
            assert db_user is not None
            assert db_user.password_hash != plain_password
            assert verify_password(plain_password, db_user.password_hash) is True
