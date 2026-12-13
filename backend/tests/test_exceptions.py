"""Tests for global HTTP and unexpected exception error envelopes."""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.exceptions import register_exception_handlers


def test_unknown_route_returns_standardized_http_404_envelope() -> None:
    """Unhandled Starlette HTTPException returns standard JSON error payload."""
    test_app = FastAPI()
    register_exception_handlers(test_app)

    with TestClient(test_app) as client:
        response = client.get("/does-not-exist")

    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "HTTP_404"
    assert body["error"]["message"]


def test_unhandled_exception_returns_500_internal_error_envelope() -> None:
    """Unexpected server exceptions return 500 INTERNAL_ERROR without leaking stack traces."""
    test_app = FastAPI()
    register_exception_handlers(test_app)

    @test_app.get("/boom")
    def boom() -> None:
        raise RuntimeError("sensitive internal detail")

    with TestClient(test_app, raise_server_exceptions=False) as client:
        response = client.get("/boom")

    assert response.status_code == 500
    body = response.json()
    assert body["error"]["code"] == "INTERNAL_ERROR"
    assert "sensitive internal detail" not in body["error"]["message"]
