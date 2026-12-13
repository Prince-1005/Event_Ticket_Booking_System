"""Application configuration loaded from environment variables."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(url: str) -> str:
    """Normalize PostgreSQL URLs to use the psycopg v3 SQLAlchemy dialect."""
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg://", 1)
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


class Settings(BaseSettings):
    """Runtime settings for the Event Ticket Booking System API."""

    app_name: str = "Event Ticket Booking System API"
    database_url: str = "sqlite:///./event_booking.db"
    jwt_secret_key: str = "dev-only-secret-key-change-in-production-min32"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def sqlalchemy_database_url(self) -> str:
        """Return normalized SQLAlchemy connection URL."""
        return normalize_database_url(self.database_url)


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
