"""TDD tests for Part 2 Task 1: Admin Event Creation (POST /api/events)."""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

import app.core.database as db_module
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.event import Event
from app.models.user import User


@pytest.fixture()
def client() -> Iterator[TestClient]:
    """Provide a FastAPI test client with isolated database state."""
    with TestClient(app) as test_client:
        yield test_client


def _seed_user_and_headers(*, role: str, email: str) -> dict[str, str]:
    """Create a user with the requested role and return Authorization headers."""
    with db_module.SessionLocal() as db:
        user = User(
            name=f"Test {role.title()}",
            email=email,
            password_hash=hash_password("StrongPass$2026"),
            role=role,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        token = create_access_token(subject=user.id, role=user.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers() -> dict[str, str]:
    """Return Bearer headers for an authenticated admin user."""
    return _seed_user_and_headers(role="admin", email="admin@events.test")


@pytest.fixture()
def user_headers() -> dict[str, str]:
    """Return Bearer headers for an authenticated standard user."""
    return _seed_user_and_headers(role="user", email="user@events.test")


def _future_iso(days: int = 10, hours: int = 0) -> str:
    """Return an ISO-8601 UTC timestamp strictly in the future."""
    return (datetime.now(UTC) + timedelta(days=days, hours=hours)).isoformat()


def _valid_single_event_payload(**overrides: object) -> dict[str, object]:
    """Build a valid single-date event creation payload with optional overrides."""
    payload: dict[str, object] = {
        "eventCode": "EVT-2027-001",
        "name": "Coldplay Live in Mumbai",
        "venue": "DY Patil Stadium",
        "category": "concert",
        "dateTime": _future_iso(days=30),
        "ticketPrice": 2500.50,
        "seatsAvailable": 500,
    }
    payload.update(overrides)
    return payload


class TestCreateEventValid:
    """Valid Admin event creation scenarios (single date & multi-date)."""

    def test_admin_creates_single_future_event_successfully(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Case 1: Admin creates event with valid future date, price > 0, seats > 0."""
        payload = _valid_single_event_payload()

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 201
        event = response.json()["event"]
        assert event["id"] is not None
        assert event["eventCode"] == "EVT-2027-001"
        assert event["name"] == "Coldplay Live in Mumbai"
        assert event["venue"] == "DY Patil Stadium"
        assert event["category"] == "concert"
        assert float(event["ticketPrice"]) == pytest.approx(2500.50)
        assert event["seatsAvailable"] == 500
        assert "dateTime" in event
        assert "createdAt" in event
        assert "updatedAt" in event

    def test_admin_creates_event_with_multiple_consecutive_future_dates(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Case 2a: Admin creates event across consecutive future dates."""
        consecutive_dates = [
            _future_iso(days=20),
            _future_iso(days=21),
            _future_iso(days=22),
        ]
        payload = {
            "eventCode": "CONF-2027",
            "name": "PyCon India",
            "venue": "Bengaluru Convention Center",
            "category": "conference",
            "dateTimes": consecutive_dates,
            "ticketPrice": 1500,
            "seatsAvailable": 300,
        }

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 201
        events = response.json()["events"]
        assert len(events) == 3
        assert len({evt["id"] for evt in events}) == 3
        assert [evt["eventCode"] for evt in events] == [
            "CONF-2027-1",
            "CONF-2027-2",
            "CONF-2027-3",
        ]
        assert all(evt["seatsAvailable"] == 300 for evt in events)

    def test_admin_creates_event_with_multiple_random_future_dates(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Case 2b: Admin creates event across non-consecutive random future dates."""
        random_dates = [
            _future_iso(days=15, hours=3),
            _future_iso(days=47, hours=5),
            _future_iso(days=120, hours=2),
        ]
        payload = {
            "eventCode": "TOUR-IND",
            "name": "Standup Comedy Tour",
            "venue": "NCPA Theatre",
            "category": "theatre",
            "dateTimes": random_dates,
            "ticketPrice": 999,
            "seatsAvailable": 120,
        }

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 201
        events = response.json()["events"]
        assert len(events) == 3
        assert len({evt["eventCode"] for evt in events}) == 3
        assert all(evt["venue"] == "NCPA Theatre" for evt in events)

    def test_admin_creates_event_with_minimum_positive_price_and_one_seat(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Smallest positive price (0.01), 1 seat, and timezone offset are accepted."""
        future_ist = (datetime.now(UTC) + timedelta(days=5)).strftime("%Y-%m-%dT%H:%M:%S+05:30")
        payload = _valid_single_event_payload(
            eventCode="  evt-min-01  ",
            name="  Indie Acoustic Night  ",
            venue="  Blue Frog  ",
            category="  Concert  ",
            dateTime=future_ist,
            ticketPrice=0.01,
            seatsAvailable=1,
        )

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 201
        event = response.json()["event"]
        assert event["eventCode"] == "EVT-MIN-01"
        assert event["name"] == "Indie Acoustic Night"
        assert event["venue"] == "Blue Frog"
        assert event["category"] == "concert"
        assert float(event["ticketPrice"]) == pytest.approx(0.01)
        assert event["seatsAvailable"] == 1

    def test_admin_creates_event_with_single_element_datetimes_and_naive_iso(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Single-item dateTimes keeps base eventCode and normalizes naive ISO timestamps."""
        naive_future = (datetime.now(UTC) + timedelta(days=25)).strftime("%Y-%m-%dT%H:%M:%S")
        payload = {
            "eventCode": "SOLO-2027",
            "name": "Solo Violin Recital",
            "venue": "Prithvi Theatre",
            "category": "theatre",
            "dateTimes": [naive_future],
            "ticketPrice": 750,
            "seatsAvailable": 80,
        }

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 201
        events = response.json()["events"]
        assert len(events) == 1
        assert events[0]["eventCode"] == "SOLO-2027"


class TestCreateEventInvalidVenue:
    """Case 3: Empty, whitespace, null, or missing venue is rejected."""

    @pytest.mark.parametrize("bad_venue", ["", "   ", None])
    def test_create_event_rejects_empty_or_null_venue(
        self, client: TestClient, admin_headers: dict[str, str], bad_venue: object
    ) -> None:
        """Empty or null venue fails with 400 VALIDATION_ERROR."""
        payload = _valid_single_event_payload(venue=bad_venue)

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []

    def test_create_event_rejects_missing_venue(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Omitting venue field fails with 400 VALIDATION_ERROR."""
        payload = _valid_single_event_payload()
        del payload["venue"]

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []


class TestCreateEventInvalidDateTime:
    """Case 4 & date boundaries: missing, null, malformed, past, or duplicate dates fail."""

    def test_create_event_rejects_missing_date_and_time(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Case 4: Not selecting any dateTime or dateTimes fails with 400 VALIDATION_ERROR."""
        payload = _valid_single_event_payload()
        del payload["dateTime"]

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []

    @pytest.mark.parametrize(
        "date_fields",
        [
            {"dateTime": None},
            {"dateTime": ""},
            {"dateTime": "not-a-date"},
            {"dateTimes": []},
            {"dateTimes": None},
            {"dateTime": _future_iso(days=5), "dateTimes": [_future_iso(days=6)]},
        ],
    )
    def test_create_event_rejects_invalid_or_ambiguous_date_fields(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        date_fields: dict[str, object],
    ) -> None:
        """Null, empty, malformed, or conflicting dateTime/dateTimes fail with 400."""
        payload = _valid_single_event_payload()
        del payload["dateTime"]
        payload.update(date_fields)

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []

    def test_create_event_rejects_past_date_time(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Past event dateTime is rejected with 400 VALIDATION_ERROR."""
        past_dt = (datetime.now(UTC) - timedelta(minutes=5)).isoformat()
        payload = _valid_single_event_payload(dateTime=past_dt)

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []

    def test_create_event_rejects_multidate_batch_with_any_past_date(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Multi-date batch containing a past date fails atomically with 400."""
        payload = _valid_single_event_payload()
        del payload["dateTime"]
        payload["dateTimes"] = [
            _future_iso(days=10),
            (datetime.now(UTC) - timedelta(days=1)).isoformat(),
        ]

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []

    def test_create_event_rejects_duplicate_dates_in_multidate_batch(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Multi-date batch with duplicate timestamps fails with 400 VALIDATION_ERROR."""
        same_dt = _future_iso(days=14)
        payload = _valid_single_event_payload()
        del payload["dateTime"]
        payload["dateTimes"] = [same_dt, same_dt]

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []


class TestCreateEventInvalidPrice:
    """Case 5: Ticket price must be strictly greater than 0."""

    @pytest.mark.parametrize(
        "bad_price",
        [0, 0.0, -1, -99.99, "free", "NaN", "Infinity", None, True, False],
    )
    def test_create_event_rejects_zero_negative_or_non_numeric_price(
        self, client: TestClient, admin_headers: dict[str, str], bad_price: object
    ) -> None:
        """Ticket price <= 0 or non-numeric fails with 400 VALIDATION_ERROR."""
        payload = _valid_single_event_payload(ticketPrice=bad_price)

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []

    def test_create_event_rejects_missing_ticket_price(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Omitting ticketPrice fails with 400 VALIDATION_ERROR."""
        payload = _valid_single_event_payload()
        del payload["ticketPrice"]

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []


class TestCreateEventInvalidSeats:
    """Case 6: Number of seats must be a whole integer strictly greater than 0."""

    @pytest.mark.parametrize("bad_seats", [0, -10, 10.5, "fifty", None, True, False])
    def test_create_event_rejects_zero_negative_fractional_or_bool_seats(
        self, client: TestClient, admin_headers: dict[str, str], bad_seats: object
    ) -> None:
        """Seats <= 0, fractional, boolean, or non-integer fails with 400 VALIDATION_ERROR."""
        payload = _valid_single_event_payload(seatsAvailable=bad_seats)

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []

    def test_create_event_rejects_missing_seats(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Omitting seatsAvailable fails with 400 VALIDATION_ERROR."""
        payload = _valid_single_event_payload()
        del payload["seatsAvailable"]

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []


class TestCreateEventInvalidMetadata:
    """Case 7 & required text fields: empty/null/missing category, name, and eventCode."""

    @pytest.mark.parametrize("bad_category", ["", "   ", None])
    def test_create_event_rejects_empty_or_null_category(
        self, client: TestClient, admin_headers: dict[str, str], bad_category: object
    ) -> None:
        """Case 7: Empty or null category fails with 400 VALIDATION_ERROR."""
        payload = _valid_single_event_payload(category=bad_category)

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []

    def test_create_event_rejects_missing_category(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Case 7: Omitting category fails with 400 VALIDATION_ERROR."""
        payload = _valid_single_event_payload()
        del payload["category"]

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []

    @pytest.mark.parametrize("field", ["name", "eventCode"])
    @pytest.mark.parametrize("bad_value", ["", "   ", None])
    def test_create_event_rejects_empty_or_null_name_and_code(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        field: str,
        bad_value: object,
    ) -> None:
        """Empty or null event name or eventCode fails with 400 VALIDATION_ERROR."""
        payload = _valid_single_event_payload(**{field: bad_value})

        response = client.post("/api/events", json=payload, headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            assert db.scalars(select(Event)).all() == []


class TestCreateEventUniqueCode:
    """BR-1: Duplicate eventCode rejection and atomic rollback."""

    def test_create_event_rejects_duplicate_event_code_case_insensitive(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Duplicate eventCode (even differing in case/whitespace) returns 409."""
        first = _valid_single_event_payload(eventCode="EVT-DUP-101")
        duplicate = _valid_single_event_payload(
            eventCode="  evt-dup-101  ",
            name="Another Show",
            dateTime=_future_iso(days=40),
        )

        res1 = client.post("/api/events", json=first, headers=admin_headers)
        res2 = client.post("/api/events", json=duplicate, headers=admin_headers)

        assert res1.status_code == 201
        assert res2.status_code == 409
        assert res2.json()["error"]["code"] == "DUPLICATE_EVENT_CODE"

    def test_create_multidate_event_rejects_partial_code_collision(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Multi-date creation rolls back atomically if any derived eventCode collides."""
        existing = _valid_single_event_payload(eventCode="FEST-2027-2")
        res_existing = client.post("/api/events", json=existing, headers=admin_headers)
        assert res_existing.status_code == 201

        batch_payload = {
            "eventCode": "FEST-2027",
            "name": "Music Fest",
            "venue": "Mahalaxmi Racecourse",
            "category": "concert",
            "dateTimes": [_future_iso(days=20), _future_iso(days=21), _future_iso(days=22)],
            "ticketPrice": 1200,
            "seatsAvailable": 200,
        }
        res_batch = client.post("/api/events", json=batch_payload, headers=admin_headers)

        assert res_batch.status_code == 409
        assert res_batch.json()["error"]["code"] == "DUPLICATE_EVENT_CODE"
        with db_module.SessionLocal() as db:
            codes = set(db.scalars(select(Event.event_code)).all())
            assert codes == {"FEST-2027-2"}


class TestCreateEventAuthorization:
    """Endpoint security: unauthenticated and non-admin callers must be blocked."""

    def test_create_event_without_token_returns_401(self, client: TestClient) -> None:
        """Unauthenticated request returns 401 UNAUTHORIZED."""
        response = client.post("/api/events", json=_valid_single_event_payload())

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_create_event_with_invalid_token_returns_401(self, client: TestClient) -> None:
        """Malformed JWT returns 401 UNAUTHORIZED."""
        response = client.post(
            "/api/events",
            json=_valid_single_event_payload(),
            headers={"Authorization": "Bearer invalid.jwt.token"},
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_create_event_by_standard_user_returns_403(
        self, client: TestClient, user_headers: dict[str, str]
    ) -> None:
        """Authenticated non-admin user is rejected with 403 FORBIDDEN."""
        response = client.post(
            "/api/events",
            json=_valid_single_event_payload(),
            headers=user_headers,
        )

        assert response.status_code == 403
        assert response.json()["error"]["code"] == "FORBIDDEN"
