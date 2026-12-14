"""Idempotent CLI script to seed realistic dummy events into PostgreSQL/Neon or SQLite."""

from datetime import timedelta
from decimal import Decimal

from sqlalchemy import select

from app.core.database import SessionLocal, init_db, utc_now
from app.models.event import Event


def _build_dummy_events() -> list[dict[str, object]]:
    """Return a diverse catalog of upcoming events plus one sold-out and one past event."""
    now = utc_now()
    return [
        {
            "event_code": "EVENT 042",
            "name": "BRUTAL SOUND SYSTEM LIVE",
            "venue": "Sabarmati Riverfront Arena, Ahmedabad",
            "category": "concert",
            "date_time": now + timedelta(days=4, hours=2),
            "ticket_price": Decimal("799.00"),
            "seats_available": 127,
        },
        {
            "event_code": "EVENT 007",
            "name": "DISTRIBUTED ARCHITECTURE SUMMIT",
            "venue": "BIEC Convention Hall, Bengaluru",
            "category": "conference",
            "date_time": now + timedelta(days=7, hours=3),
            "ticket_price": Decimal("1499.00"),
            "seats_available": 84,
        },
        {
            "event_code": "EVENT 019",
            "name": "CONCRETE COURT INVITATIONAL FINALS",
            "venue": "NSCI Dome, Mumbai",
            "category": "sports",
            "date_time": now + timedelta(days=2, hours=5),
            "ticket_price": Decimal("599.00"),
            "seats_available": 9,
        },
        {
            "event_code": "EVENT 024",
            "name": "THE IRON MONOLOGUE — PREMIERE",
            "venue": "Tagore Memorial Hall, Ahmedabad",
            "category": "theatre",
            "date_time": now + timedelta(days=11, hours=4),
            "ticket_price": Decimal("450.00"),
            "seats_available": 0,
        },
        {
            "event_code": "EVENT 031",
            "name": "MODULAR NOISE & SYNTHESIS NIGHT",
            "venue": "Balewadi Amphitheatre, Pune",
            "category": "concert",
            "date_time": now + timedelta(days=16, hours=6),
            "ticket_price": Decimal("999.00"),
            "seats_available": 60,
        },
        {
            "event_code": "EVENT 088",
            "name": "TYPOGRAPHY & POSTER DESIGN FORUM",
            "venue": "India Habitat Centre, New Delhi",
            "category": "conference",
            "date_time": now + timedelta(days=22, hours=1),
            "ticket_price": Decimal("1299.00"),
            "seats_available": 195,
        },
        {
            "event_code": "EVENT 104",
            "name": "INDIE ACOUSTIC ROOFTOP SESSIONS",
            "venue": "Gachibowli Courtyard, Hyderabad",
            "category": "concert",
            "date_time": now + timedelta(days=5, hours=7),
            "ticket_price": Decimal("399.00"),
            "seats_available": 45,
        },
        {
            "event_code": "EVENT 112",
            "name": "AI SYSTEMS & FASTAPI WORKSHOP",
            "venue": "T-Hub Innovation Center, Hyderabad",
            "category": "conference",
            "date_time": now + timedelta(days=14, hours=2),
            "ticket_price": Decimal("1999.00"),
            "seats_available": 12,
        },
        {
            "event_code": "EVENT 125",
            "name": "NIGHT MARATHON & RELAY CHALLENGE",
            "venue": "Marine Drive Promenade, Mumbai",
            "category": "sports",
            "date_time": now + timedelta(days=19, hours=4),
            "ticket_price": Decimal("350.00"),
            "seats_available": 250,
        },
        {
            "event_code": "EVENT 133",
            "name": "SHADOW PLAYS OF RAJASTHAN",
            "venue": "Jawahar Kala Kendra, Jaipur",
            "category": "theatre",
            "date_time": now + timedelta(days=9, hours=5),
            "ticket_price": Decimal("499.00"),
            "seats_available": 38,
        },
        {
            "event_code": "EVENT 141",
            "name": "COASTAL ELECTRONIC WEEKENDER",
            "venue": "ECR Open Air Grounds, Chennai",
            "category": "concert",
            "date_time": now + timedelta(days=27, hours=6),
            "ticket_price": Decimal("2499.00"),
            "seats_available": 75,
        },
        {
            "event_code": "EVENT 150",
            "name": "PRO KABADDI EXHIBITION SHOWDOWN",
            "venue": "Kanteerava Indoor Stadium, Bengaluru",
            "category": "sports",
            "date_time": now + timedelta(days=12, hours=3),
            "ticket_price": Decimal("850.00"),
            "seats_available": 11,
        },
        # Past events (excluded from GET /api/events upcoming listing; useful for DB/admin history)
        {
            "event_code": "EVENT 001",
            "name": "ARCHIVE OPENING STAGE",
            "venue": "Prithvi Theatre, Mumbai",
            "category": "theatre",
            "date_time": now - timedelta(days=2, hours=3),
            "ticket_price": Decimal("650.00"),
            "seats_available": 14,
        },
        {
            "event_code": "EVENT 002",
            "name": "WINTER VINYL & BASS COLLECTIVE",
            "venue": "AntiSocial, Lower Parel, Mumbai",
            "category": "concert",
            "date_time": now - timedelta(days=6, hours=4),
            "ticket_price": Decimal("550.00"),
            "seats_available": 0,
        },
        {
            "event_code": "EVENT 003",
            "name": "CLOUD NATIVE & PYTHON CONF 2026",
            "venue": "NIMHANS Convention Centre, Bengaluru",
            "category": "conference",
            "date_time": now - timedelta(days=12, hours=2),
            "ticket_price": Decimal("1799.00"),
            "seats_available": 22,
        },
        {
            "event_code": "EVENT 004",
            "name": "MONSOON CUP 5-A-SIDE FINALS",
            "venue": "EKA Arena, Ahmedabad",
            "category": "sports",
            "date_time": now - timedelta(days=20, hours=5),
            "ticket_price": Decimal("400.00"),
            "seats_available": 6,
        },
    ]


def main() -> int:
    """Insert dummy events if their event_code does not already exist."""
    init_db()
    inserted = 0
    skipped = 0

    with SessionLocal() as db:
        for data in _build_dummy_events():
            code = str(data["event_code"])
            existing = db.scalar(select(Event).where(Event.event_code == code))
            if existing is not None:
                skipped += 1
                continue
            db.add(Event(**data))
            inserted += 1
        db.commit()

    print(f"Seed complete: {inserted} event(s) added, {skipped} already existed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
