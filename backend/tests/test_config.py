"""Unit tests for application settings and database URL normalization."""

from app.core.config import Settings, normalize_database_url
from app.core.database import _build_engine_kwargs


def test_normalize_database_url_converts_postgres_schemes() -> None:
    """Render/Neon postgres:// and postgresql:// URLs normalize to psycopg v3 dialect."""
    assert (
        normalize_database_url("postgres://user:pass@host/db")
        == "postgresql+psycopg://user:pass@host/db"
    )
    assert (
        normalize_database_url("postgresql://user:pass@host/db?sslmode=require")
        == "postgresql+psycopg://user:pass@host/db?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql+psycopg://user:pass@host/db")
        == "postgresql+psycopg://user:pass@host/db"
    )
    assert normalize_database_url("sqlite:///./local.db") == "sqlite:///./local.db"


def test_settings_exposes_normalized_sqlalchemy_url() -> None:
    """Settings.sqlalchemy_database_url applies dialect normalization."""
    settings = Settings(database_url="postgresql://neon_user:secret@ep-host.neon.tech/neondb")
    assert (
        settings.sqlalchemy_database_url
        == "postgresql+psycopg://neon_user:secret@ep-host.neon.tech/neondb"
    )


def test_settings_parses_comma_separated_cors_origins() -> None:
    """Settings.cors_origin_list trims whitespace, trailing slashes, and splits origins."""
    settings = Settings(
        cors_origins="https://events-app.pages.dev/, http://localhost:5173 , "
    )
    assert settings.cors_origin_list == [
        "https://events-app.pages.dev",
        "http://localhost:5173",
    ]


def test_build_engine_kwargs_enables_pool_recycle_for_postgres() -> None:
    """PostgreSQL URLs recycle pooled connections for Neon serverless reliability."""
    pg_kwargs = _build_engine_kwargs("postgresql+psycopg://u:p@host/db?sslmode=require")
    assert pg_kwargs["pool_pre_ping"] is True
    assert pg_kwargs["pool_recycle"] == 300

    sqlite_kwargs = _build_engine_kwargs("sqlite:///./local.db")
    assert sqlite_kwargs["pool_pre_ping"] is True
    assert "pool_recycle" not in sqlite_kwargs
