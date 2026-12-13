"""TDD tests for Task 2: User Login & JWT Authentication."""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

import app.core.database as db_module
from app.core.config import get_settings
from app.core.dependencies import get_current_user, require_admin
from app.core.exceptions import register_exception_handlers
from app.core.security import create_access_token, decode_access_token, hash_password
from app.main import app
from app.models.user import User


@pytest.fixture()
def client() -> Iterator[TestClient]:
    """Provide a FastAPI test client for auth endpoints."""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def protected_client() -> Iterator[TestClient]:
    """Provide a test FastAPI app wired with auth dependencies and error handlers."""
    test_app = FastAPI()
    register_exception_handlers(test_app)

    @test_app.get("/protected/me")
    def protected_me(user: Annotated[User, Depends(get_current_user)]) -> dict[str, str]:
        return {"id": user.id, "email": user.email, "role": user.role}

    @test_app.get("/protected/admin")
    def protected_admin(admin: Annotated[User, Depends(require_admin)]) -> dict[str, str]:
        return {"id": admin.id, "role": admin.role}

    with TestClient(test_app) as test_client:
        yield test_client


def _register_default_user(client: TestClient) -> dict:
    """Register standard user prashant and return the created user dict."""
    res = client.post(
        "/api/auth/register",
        json={
            "name": "prashant",
            "email": "prashant@anthropic.com",
            "password": "FSAfweiub$242398y",
            "role": "User",
        },
    )
    assert res.status_code == 201
    return res.json()["user"]


def _seed_admin_user() -> User:
    """Persist an admin user directly in the test database."""
    with db_module.SessionLocal() as db:
        admin = User(
            name="Admin User",
            email="admin@example.com",
            password_hash=hash_password("AdminPass$2026"),
            role="admin",
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)
        return admin


class TestUserLoginValid:
    """Valid login and token issuance scenarios."""

    def test_login_valid_credentials_returns_jwt_and_user(self, client: TestClient) -> None:
        """Registered user logging in with valid credentials gets 200, JWT token, and profile."""
        created_user = _register_default_user(client)

        response = client.post(
            "/api/auth/login",
            json={
                "email": "prashant@anthropic.com",
                "password": "FSAfweiub$242398y",
            },
        )

        assert response.status_code == 200
        body = response.json()
        assert isinstance(body["token"], str)
        assert len(body["token"].split(".")) == 3

        user = body["user"]
        assert user["id"] == created_user["id"]
        assert user["name"] == "prashant"
        assert user["email"] == "prashant@anthropic.com"
        assert user["role"] == "user"
        assert "createdAt" in user
        assert "password" not in user
        assert "passwordHash" not in user

        claims = decode_access_token(body["token"])
        assert claims["sub"] == created_user["id"]
        assert claims["role"] == "user"
        assert claims["exp"] > int(datetime.now(UTC).timestamp())

    def test_login_normalizes_email_case_and_whitespace(self, client: TestClient) -> None:
        """Login succeeds when email has extra whitespace or mixed casing."""
        _register_default_user(client)

        response = client.post(
            "/api/auth/login",
            json={
                "email": "  PRASHANT@Anthropic.COM  ",
                "password": "FSAfweiub$242398y",
            },
        )

        assert response.status_code == 200
        assert response.json()["user"]["email"] == "prashant@anthropic.com"
        assert response.json()["token"]

    def test_login_admin_user_receives_admin_role_in_token_and_body(
        self, client: TestClient
    ) -> None:
        """Seeded admin account receives role='admin' in response and JWT claims."""
        admin = _seed_admin_user()

        response = client.post(
            "/api/auth/login",
            json={
                "email": "admin@example.com",
                "password": "AdminPass$2026",
            },
        )

        assert response.status_code == 200
        body = response.json()
        assert body["user"]["id"] == admin.id
        assert body["user"]["role"] == "admin"
        claims = decode_access_token(body["token"])
        assert claims["sub"] == admin.id
        assert claims["role"] == "admin"


class TestUserLoginInvalidCredentials:
    """Invalid credential login scenarios (wrong password or unknown email)."""

    def test_login_right_email_wrong_password_returns_401(self, client: TestClient) -> None:
        """Test1: Valid email with wrong password fails with 401 INVALID_CREDENTIALS."""
        _register_default_user(client)

        response = client.post(
            "/api/auth/login",
            json={
                "email": "prashant@anthropic.com",
                "password": "WrongPassword!123",
            },
        )

        assert response.status_code == 401
        body = response.json()
        assert body["error"]["code"] == "INVALID_CREDENTIALS"
        assert "token" not in body

    def test_login_password_is_case_sensitive(self, client: TestClient) -> None:
        """Password matching is strictly case-sensitive."""
        _register_default_user(client)

        response = client.post(
            "/api/auth/login",
            json={
                "email": "prashant@anthropic.com",
                "password": "fsafweiub$242398y",
            },
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"

    def test_login_short_non_empty_wrong_password_returns_401_not_400(
        self, client: TestClient
    ) -> None:
        """Login does not reject wrong non-empty password with registration complexity 400."""
        _register_default_user(client)

        response = client.post(
            "/api/auth/login",
            json={
                "email": "prashant@anthropic.com",
                "password": "wrong",
            },
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"

    def test_login_unknown_email_returns_401_invalid_credentials(
        self, client: TestClient
    ) -> None:
        """Unregistered email returns generic 401 INVALID_CREDENTIALS."""
        response = client.post(
            "/api/auth/login",
            json={
                "email": "nobody@example.com",
                "password": "FSAfweiub$242398y",
            },
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"


class TestUserLoginValidation:
    """Malformed or missing login payload fields return 400 VALIDATION_ERROR."""

    @pytest.mark.parametrize(
        "payload",
        [
            {"email": "", "password": "FSAfweiub$242398y"},
            {"email": "not-an-email", "password": "FSAfweiub$242398y"},
            {"email": 12345, "password": "FSAfweiub$242398y"},
            {"password": "FSAfweiub$242398y"},
            {"email": "prashant@anthropic.com", "password": ""},
            {"email": "prashant@anthropic.com", "password": "   "},
            {"email": "prashant@anthropic.com"},
        ],
    )
    def test_login_rejects_malformed_or_missing_fields(
        self, client: TestClient, payload: dict
    ) -> None:
        """Missing/malformed email or empty password returns 400 VALIDATION_ERROR."""
        response = client.post("/api/auth/login", json=payload)

        assert response.status_code == 400
        body = response.json()
        assert body["error"]["code"] == "VALIDATION_ERROR"
        assert body["error"]["message"]
        assert not body["error"]["message"].startswith("Value error, ")


class TestJwtAuthenticationAndAuthorization:
    """Test2 & security checks: missing, expired, malformed, tampered, and role-scoped JWTs."""

    def test_missing_authorization_header_returns_401(
        self, protected_client: TestClient
    ) -> None:
        """Request without Authorization header fails with 401 UNAUTHORIZED."""
        response = protected_client.get("/protected/me")

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    @pytest.mark.parametrize(
        "header_value",
        [
            "Basic dXNlcjpwYXNz",
            "Bearer",
            "Bearer ",
            "Bearer invalid-token-string",
            "Bearer abc.def.ghi",
        ],
    )
    def test_invalid_authorization_header_or_malformed_jwt_returns_401(
        self, protected_client: TestClient, header_value: str
    ) -> None:
        """Non-Bearer schemes, empty Bearer tokens, and malformed JWTs return 401."""
        response = protected_client.get(
            "/protected/me",
            headers={"Authorization": header_value},
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_expired_jwt_returns_401(
        self, client: TestClient, protected_client: TestClient
    ) -> None:
        """Expired JWT token is rejected with 401 UNAUTHORIZED."""
        user = _register_default_user(client)
        expired_token = create_access_token(
            subject=user["id"],
            role=user["role"],
            expires_delta=timedelta(seconds=-10),
        )

        response = protected_client.get(
            "/protected/me",
            headers={"Authorization": f"Bearer {expired_token}"},
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_jwt_signed_with_wrong_secret_returns_401(
        self, client: TestClient, protected_client: TestClient
    ) -> None:
        """JWT signed with an untrusted secret fails verification with 401."""
        user = _register_default_user(client)
        settings = get_settings()
        forged_token = jwt.encode(
            {
                "sub": user["id"],
                "role": "admin",
                "exp": datetime.now(UTC) + timedelta(minutes=30),
            },
            "wrong-secret-key",
            algorithm=settings.jwt_algorithm,
        )

        response = protected_client.get(
            "/protected/me",
            headers={"Authorization": f"Bearer {forged_token}"},
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_jwt_tampered_payload_returns_401(
        self, client: TestClient, protected_client: TestClient
    ) -> None:
        """Modifying JWT payload without re-signing invalidates signature."""
        user = _register_default_user(client)
        valid_token = create_access_token(subject=user["id"], role=user["role"])
        header_b64, _payload_b64, sig_b64 = valid_token.split(".")
        tampered_token = f"{header_b64}.eyJzdWIiOiJmYWtlIiwicm9sZSI6ImFkbWluIn0.{sig_b64}"

        response = protected_client.get(
            "/protected/me",
            headers={"Authorization": f"Bearer {tampered_token}"},
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_jwt_none_algorithm_rejected_with_401(
        self, client: TestClient, protected_client: TestClient
    ) -> None:
        """Unsigned JWT using 'none' algorithm is rejected with 401."""
        user = _register_default_user(client)
        unsigned_token = jwt.encode(
            {"sub": user["id"], "role": "admin"},
            key=None,
            algorithm="none",
        )

        response = protected_client.get(
            "/protected/me",
            headers={"Authorization": f"Bearer {unsigned_token}"},
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_jwt_for_nonexistent_user_returns_401(
        self, protected_client: TestClient
    ) -> None:
        """Validly signed JWT whose subject user does not exist returns 401."""
        orphan_token = create_access_token(subject="nonexistent-user-id", role="user")

        response = protected_client.get(
            "/protected/me",
            headers={"Authorization": f"Bearer {orphan_token}"},
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_valid_user_jwt_accesses_user_route_and_is_forbidden_on_admin_route(
        self, client: TestClient, protected_client: TestClient
    ) -> None:
        """Valid user JWT succeeds on protected route (200) and gets 403 on admin route."""
        user = _register_default_user(client)
        login_res = client.post(
            "/api/auth/login",
            json={"email": "prashant@anthropic.com", "password": "FSAfweiub$242398y"},
        )
        assert login_res.status_code == 200
        token = login_res.json()["token"]

        me_res = protected_client.get(
            "/protected/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        admin_res = protected_client.get(
            "/protected/admin",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert me_res.status_code == 200
        assert me_res.json()["id"] == user["id"]
        assert admin_res.status_code == 403
        assert admin_res.json()["error"]["code"] == "FORBIDDEN"

    def test_valid_admin_jwt_accesses_admin_route(
        self, client: TestClient, protected_client: TestClient
    ) -> None:
        """Valid admin JWT succeeds on admin-protected route with 200."""
        admin = _seed_admin_user()
        login_res = client.post(
            "/api/auth/login",
            json={"email": "admin@example.com", "password": "AdminPass$2026"},
        )
        assert login_res.status_code == 200
        token = login_res.json()["token"]

        admin_res = protected_client.get(
            "/protected/admin",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert admin_res.status_code == 200
        assert admin_res.json()["id"] == admin.id
        assert admin_res.json()["role"] == "admin"
