"""TDD tests for Part 2 Task 2: Admin Event Update, Delete, and Add Seats."""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

import app.core.database as db_module
from app.core.exceptions import DuplicateEventCodeError
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.event import Event
from app.models.user import User
from app.services.event_service import _commit_with_unique_code_guard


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
    return _seed_user_and_headers(role="admin", email="admin@manage.test")


@pytest.fixture()
def user_headers() -> dict[str, str]:
    """Return Bearer headers for an authenticated standard user."""
    return _seed_user_and_headers(role="user", email="user@manage.test")


def _future_iso(days: int = 15) -> str:
    """Return an ISO-8601 UTC timestamp strictly in the future."""
    return (datetime.now(UTC) + timedelta(days=days)).isoformat()


def _create_event(
    client: TestClient,
    admin_headers: dict[str, str],
    *,
    event_code: str = "EVT-MGR-001",
    name: str = "Tech Summit 2027",
    venue: str = "Jio World Convention Centre",
    category: str = "conference",
    days_ahead: int = 30,
    ticket_price: float = 1999.00,
    seats_available: int = 100,
) -> dict:
    """Create a baseline event via API and return the created event payload."""
    res = client.post(
        "/api/events",
        json={
            "eventCode": event_code,
            "name": name,
            "venue": venue,
            "category": category,
            "dateTime": _future_iso(days=days_ahead),
            "ticketPrice": ticket_price,
            "seatsAvailable": seats_available,
        },
        headers=admin_headers,
    )
    assert res.status_code == 201
    return res.json()["event"]


class TestAdminAddSeatsValid:
    """Case 1: Valid add-seats operations by authenticated Admin."""

    def test_admin_adds_positive_seats_increments_availability(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Case 1: Adding seats > 0 increments seatsAvailable and persists to DB."""
        event = _create_event(client, admin_headers, seats_available=100)

        response = client.post(
            f"/api/events/{event['id']}/add-seats",
            json={"seats": 50},
            headers=admin_headers,
        )

        assert response.status_code == 200
        updated = response.json()["event"]
        assert updated["id"] == event["id"]
        assert updated["seatsAvailable"] == 150

        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 150

    def test_admin_adds_seats_to_sold_out_event(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Admin can replenish seats on an event that currently has 0 seats left."""
        event = _create_event(client, admin_headers, seats_available=10)
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            db_event.seats_available = 0
            db.commit()

        response = client.post(
            f"/api/events/{event['id']}/add-seats",
            json={"seats": 25},
            headers=admin_headers,
        )

        assert response.status_code == 200
        assert response.json()["event"]["seatsAvailable"] == 25

    def test_admin_adds_seats_multiple_times_cumulatively(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Repeated add-seats calls accumulate accurately."""
        event = _create_event(client, admin_headers, seats_available=10)

        res1 = client.post(
            f"/api/events/{event['id']}/add-seats",
            json={"seats": 5},
            headers=admin_headers,
        )
        res2 = client.post(
            f"/api/events/{event['id']}/add-seats",
            json={"seats": 15},
            headers=admin_headers,
        )

        assert res1.status_code == 200
        assert res2.status_code == 200
        assert res2.json()["event"]["seatsAvailable"] == 30


class TestAdminAddSeatsInvalid:
    """Case 2 & invalid inputs for add-seats endpoint."""

    @pytest.mark.parametrize("bad_seats", [0, -1, -50, 2.5, "twenty", None, True, False])
    def test_add_seats_rejects_zero_negative_fractional_or_non_int(
        self, client: TestClient, admin_headers: dict[str, str], bad_seats: object
    ) -> None:
        """Case 2: Adding 0 or invalid seats returns 400 INVALID_SEAT_COUNT without DB change."""
        event = _create_event(client, admin_headers, seats_available=40)

        response = client.post(
            f"/api/events/{event['id']}/add-seats",
            json={"seats": bad_seats},
            headers=admin_headers,
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "INVALID_SEAT_COUNT"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 40

    def test_add_seats_rejects_missing_seats_field(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Missing seats field returns 400 INVALID_SEAT_COUNT."""
        event = _create_event(client, admin_headers, seats_available=40)

        response = client.post(
            f"/api/events/{event['id']}/add-seats",
            json={},
            headers=admin_headers,
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "INVALID_SEAT_COUNT"

    @pytest.mark.parametrize("bad_body", [[], None, {"seat": 10}])
    def test_add_seats_rejects_non_object_or_typo_payload(
        self, client: TestClient, admin_headers: dict[str, str], bad_body: object
    ) -> None:
        """Non-object JSON bodies or typo keys fail with 400 INVALID_SEAT_COUNT."""
        event = _create_event(client, admin_headers, seats_available=40)

        response = client.post(
            f"/api/events/{event['id']}/add-seats",
            json=bad_body,
            headers=admin_headers,
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "INVALID_SEAT_COUNT"

    def test_add_seats_nonexistent_event_returns_404(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Adding seats to unknown event ID returns 404 EVENT_NOT_FOUND."""
        response = client.post(
            "/api/events/nonexistent-event-id/add-seats",
            json={"seats": 20},
            headers=admin_headers,
        )

        assert response.status_code == 404
        assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"


class TestAdminDeleteEvent:
    """Case 3: Cancel / delete whole event by authenticated Admin."""

    def test_admin_deletes_existing_event_successfully(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Case 3: Admin deletes event and record is removed from database."""
        event = _create_event(client, admin_headers, event_code="EVT-DEL-01")

        response = client.delete(f"/api/events/{event['id']}", headers=admin_headers)

        assert response.status_code in (200, 204)
        with db_module.SessionLocal() as db:
            assert db.scalar(select(Event).where(Event.id == event["id"])) is None

    def test_admin_deleting_nonexistent_event_returns_404(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Deleting an unknown event ID returns 404 EVENT_NOT_FOUND."""
        response = client.delete("/api/events/nonexistent-id", headers=admin_headers)

        assert response.status_code == 404
        assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"

    def test_admin_cannot_delete_same_event_twice(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Deleting an already-deleted event returns 404 EVENT_NOT_FOUND."""
        event = _create_event(client, admin_headers, event_code="EVT-DEL-02")

        res1 = client.delete(f"/api/events/{event['id']}", headers=admin_headers)
        res2 = client.delete(f"/api/events/{event['id']}", headers=admin_headers)

        assert res1.status_code in (200, 204)
        assert res2.status_code == 404
        assert res2.json()["error"]["code"] == "EVENT_NOT_FOUND"


class TestAdminUpdateEventValid:
    """Case 4: Valid partial and full event updates by authenticated Admin."""

    def test_admin_updates_event_with_full_valid_details(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Case 4a: Admin updates all editable fields including a new unique eventCode."""
        event = _create_event(client, admin_headers, event_code="EVT-UPD-01")
        new_date = _future_iso(days=60)

        response = client.put(
            f"/api/events/{event['id']}",
            json={
                "eventCode": "  evt-upd-99  ",
                "name": "  Updated Tech Summit  ",
                "venue": "  BKC Grand Hall  ",
                "category": "  Workshop  ",
                "dateTime": new_date,
                "ticketPrice": 2499.75,
                "seatsAvailable": 250,
            },
            headers=admin_headers,
        )

        assert response.status_code == 200
        updated = response.json()["event"]
        assert updated["id"] == event["id"]
        assert updated["eventCode"] == "EVT-UPD-99"
        assert updated["name"] == "Updated Tech Summit"
        assert updated["venue"] == "BKC Grand Hall"
        assert updated["category"] == "workshop"
        assert float(updated["ticketPrice"]) == pytest.approx(2499.75)
        assert updated["seatsAvailable"] == 250

    def test_admin_partially_updates_event_keeping_same_event_code(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Case 4b: Partial update (or re-sending own eventCode) succeeds without self-conflict."""
        event = _create_event(
            client,
            admin_headers,
            event_code="EVT-PARTIAL-1",
            venue="Old Auditorium",
            ticket_price=500.00,
        )

        response = client.put(
            f"/api/events/{event['id']}",
            json={
                "eventCode": "EVT-PARTIAL-1",
                "venue": "New Arena",
                "ticketPrice": 750.00,
            },
            headers=admin_headers,
        )

        assert response.status_code == 200
        updated = response.json()["event"]
        assert updated["eventCode"] == "EVT-PARTIAL-1"
        assert updated["name"] == "Tech Summit 2027"
        assert updated["venue"] == "New Arena"
        assert float(updated["ticketPrice"]) == pytest.approx(750.00)
        assert updated["seatsAvailable"] == 100

    def test_admin_can_update_sold_out_event_details(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Updating a sold-out event (seatsAvailable=0) succeeds."""
        event = _create_event(client, admin_headers, event_code="EVT-SOLDOUT-UPD")
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            db_event.seats_available = 0
            db.commit()

        response = client.put(
            f"/api/events/{event['id']}",
            json={"venue": "Updated Soldout Venue", "seatsAvailable": 0},
            headers=admin_headers,
        )

        assert response.status_code == 200
        assert response.json()["event"]["venue"] == "Updated Soldout Venue"
        assert response.json()["event"]["seatsAvailable"] == 0


class TestAdminUpdateEventInvalid:
    """Case 5: Invalid details, conflicts, and missing target on PUT /api/events/:id."""

    @pytest.mark.parametrize(
        "bad_payload",
        [
            {},
            {"name": ""},
            {"name": "   "},
            {"name": None},
            {"venue": ""},
            {"venue": "   "},
            {"venue": None},
            {"category": ""},
            {"category": None},
            {"eventCode": ""},
            {"eventCode": "   "},
            {"eventCode": None},
            {"ticketPrice": 0},
            {"ticketPrice": -100},
            {"ticketPrice": "free"},
            {"ticketPrice": True},
            {"seatsAvailable": -1},
            {"seatsAvailable": 10.5},
            {"seatsAvailable": "ten"},
            {"seatsAvailable": True},
            {"seatsAvailable": None},
            {"dateTime": "not-a-date"},
            {"dateTime": None},
        ],
    )
    def test_update_event_rejects_invalid_fields(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        bad_payload: dict[str, object],
    ) -> None:
        """Case 5: Invalid or empty update payloads return 400 VALIDATION_ERROR."""
        event = _create_event(client, admin_headers, event_code="EVT-INV-01", venue="Original")

        response = client.put(
            f"/api/events/{event['id']}",
            json=bad_payload,
            headers=admin_headers,
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.venue == "Original"

    def test_update_event_rejects_past_date_time(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Updating an event to a past dateTime is rejected with 400 VALIDATION_ERROR."""
        event = _create_event(client, admin_headers, event_code="EVT-PAST-UPD")
        past_dt = (datetime.now(UTC) - timedelta(hours=1)).isoformat()

        response = client.put(
            f"/api/events/{event['id']}",
            json={"dateTime": past_dt},
            headers=admin_headers,
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"

    def test_update_event_rejects_colliding_event_code_from_other_event(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """BR-1: Updating eventCode to another event's code returns 409 DUPLICATE_EVENT_CODE."""
        event_a = _create_event(client, admin_headers, event_code="EVT-CODE-A")
        event_b = _create_event(client, admin_headers, event_code="EVT-CODE-B")

        response = client.put(
            f"/api/events/{event_b['id']}",
            json={"eventCode": "  evt-code-a  "},
            headers=admin_headers,
        )

        assert response.status_code == 409
        assert response.json()["error"]["code"] == "DUPLICATE_EVENT_CODE"
        with db_module.SessionLocal() as db:
            db_b = db.scalar(select(Event).where(Event.id == event_b["id"]))
            assert db_b is not None
            assert db_b.event_code == event_a["eventCode"].replace("-A", "-B")

    def test_update_nonexistent_event_returns_404(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Updating an unknown event ID returns 404 EVENT_NOT_FOUND."""
        response = client.put(
            "/api/events/nonexistent-event-id",
            json={"venue": "Updated Venue"},
            headers=admin_headers,
        )

        assert response.status_code == 404
        assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"


class TestAdminEventManagementAuthorization:
    """Unauthenticated and non-admin users are blocked across update, delete, and add-seats."""

    @pytest.mark.parametrize(
        ("method", "suffix", "body"),
        [
            ("PUT", "", {"venue": "Hacked Venue"}),
            ("DELETE", "", None),
            ("POST", "/add-seats", {"seats": 10}),
        ],
    )
    def test_unauthenticated_requests_return_401(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        method: str,
        suffix: str,
        body: dict[str, object] | None,
    ) -> None:
        """Missing JWT returns 401 UNAUTHORIZED."""
        event = _create_event(client, admin_headers, event_code="EVT-AUTH-401")

        response = client.request(method, f"/api/events/{event['id']}{suffix}", json=body)

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    @pytest.mark.parametrize(
        ("method", "suffix", "body"),
        [
            ("PUT", "", {"venue": "Hacked Venue"}),
            ("DELETE", "", None),
            ("POST", "/add-seats", {"seats": 10}),
        ],
    )
    def test_non_admin_user_requests_return_403_and_leave_event_unchanged(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
        method: str,
        suffix: str,
        body: dict[str, object] | None,
    ) -> None:
        """Standard user JWT returns 403 FORBIDDEN and leaves DB state intact."""
        event = _create_event(
            client,
            admin_headers,
            event_code="EVT-AUTH-403",
            venue="Protected Venue",
            seats_available=50,
        )

        response = client.request(
            method,
            f"/api/events/{event['id']}{suffix}",
            json=body,
            headers=user_headers,
        )

        assert response.status_code == 403
        assert response.json()["error"]["code"] == "FORBIDDEN"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.venue == "Protected Venue"
            assert db_event.seats_available == 50


def test_commit_with_unique_code_guard_handles_integrity_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Race-condition IntegrityError on commit rolls back and raises DuplicateEventCodeError."""
    with db_module.SessionLocal() as db:
        rolled_back = False

        def fake_commit() -> None:
            raise IntegrityError("INSERT", {}, Exception("UNIQUE constraint failed"))

        def fake_rollback() -> None:
            nonlocal rolled_back
            rolled_back = True

        monkeypatch.setattr(db, "commit", fake_commit)
        monkeypatch.setattr(db, "rollback", fake_rollback)

        with pytest.raises(DuplicateEventCodeError):
            _commit_with_unique_code_guard(db)

        assert rolled_back is True
