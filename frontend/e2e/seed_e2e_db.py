"""Prepare an isolated SQLite database for local full-stack Playwright E2E testing."""

from datetime import UTC, datetime, timedelta
import os
from pathlib import Path
import sys

# Ensure backend package is importable when invoked from frontend/ or repo root
REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
sys.path.insert(0, str(BACKEND_DIR))

DB_PATH = Path(__file__).resolve().parent / "e2e_event_booking.db"
if DB_PATH.exists():
    DB_PATH.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{DB_PATH.as_posix()}"

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.core.database import SessionLocal, init_db  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.booking import Booking  # noqa: E402
from app.models.event import Event  # noqa: E402
from app.models.user import User  # noqa: E402


def seed() -> None:
    """Create schema, Admin account, and a past event booking fixture to verify past-event guards."""
    init_db()
    with SessionLocal() as db:
        admin = User(
            name="Prakash Admin",
            email="prakash.e2e@google.com",
            password_hash=hash_password("Admin$Pass123"),
            role="admin",
        )
        regular = User(
            name="Prashant E2E",
            email="prashant.seed@anthropic.com",
            password_hash=hash_password("User$Pass123"),
            role="user",
        )
        past_event = Event(
            event_code="EVENT 001",
            name="PAST ARCHIVE STAGE",
            venue="MUMBAI",
            category="theatre",
            date_time=datetime.now(UTC) - timedelta(days=2),
            ticket_price=500.0,
            seats_available=20,
        )
        sold_out_event = Event(
            event_code="EVENT 024",
            name="SOLD OUT ARENA FINALS",
            venue="BENGALURU",
            category="sports",
            date_time=datetime.now(UTC) + timedelta(days=10),
            ticket_price=950.0,
            seats_available=0,
        )
        db.add_all([admin, regular, past_event, sold_out_event])
        db.flush()

        past_booking = Booking(
            user_id=regular.id,
            event_id=past_event.id,
            tickets=1,
            total_price=500.0,
            status="confirmed",
        )
        db.add(past_booking)
        db.commit()
    print(f"Seeded E2E SQLite database at {DB_PATH}")


if __name__ == "__main__":
    seed()
