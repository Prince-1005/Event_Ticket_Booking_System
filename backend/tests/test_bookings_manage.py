"""TDD tests for Part 3 Task 2: My Bookings & Booking Cancellation."""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

import app.core.database as db_module
import app.services.booking_service as booking_service
from app.core.exceptions import BookingAlreadyCancelledError
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User


@pytest.fixture()
def client() -> Iterator[TestClient]:
    """Provide a FastAPI test client with isolated database state."""
    with TestClient(app) as test_client:
        yield test_client


def _seed_user(*, role: str, email: str, name: str = "Test User") -> tuple[str, dict[str, str]]:
    """Persist a user and return (user_id, Authorization headers)."""
    with db_module.SessionLocal() as db:
        user = User(
            name=name,
            email=email,
            password_hash=hash_password("StrongPass$2026"),
            role=role,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        token = create_access_token(subject=user.id, role=user.role)
        return user.id, {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers() -> dict[str, str]:
    """Return Bearer headers for an authenticated admin user."""
    _, headers = _seed_user(role="admin", email="admin@cancel.test", name="Admin")
    return headers


@pytest.fixture()
def user_context() -> tuple[str, dict[str, str]]:
    """Return (user_id, Bearer headers) for an authenticated standard user."""
    return _seed_user(role="user", email="owner@cancel.test", name="Prashant")


def _future_iso(days: int = 20) -> str:
    """Return an ISO-8601 UTC timestamp strictly in the future."""
    return (datetime.now(UTC) + timedelta(days=days)).isoformat()


def _create_event(
    client: TestClient,
    admin_headers: dict[str, str],
    *,
    event_code: str = "EVT-CAN-001",
    date_time: str | None = None,
    ticket_price: float = 500.00,
    seats_available: int = 10,
) -> dict:
    """Create a future event via API and return its payload."""
    res = client.post(
        "/api/events",
        json={
            "eventCode": event_code,
            "name": "Arijit Singh Live",
            "venue": "Jio Garden",
            "category": "concert",
            "dateTime": date_time or _future_iso(days=20),
            "ticketPrice": ticket_price,
            "seatsAvailable": seats_available,
        },
        headers=admin_headers,
    )
    assert res.status_code == 201
    return res.json()["event"]


def _book_tickets(
    client: TestClient,
    user_headers: dict[str, str],
    event_id: str,
    *,
    tickets: int = 2,
) -> dict:
    """Create a booking via API and return its payload."""
    res = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": tickets},
        headers=user_headers,
    )
    assert res.status_code == 201
    return res.json()["booking"]


class TestGetMyBookings:
    """GET /api/bookings/me listing, scoping, and auth checks."""

    def test_get_my_bookings_returns_empty_list_when_none_exist(
        self, client: TestClient, user_context: tuple[str, dict[str, str]]
    ) -> None:
        """Authenticated user with no bookings gets 200 and an empty bookings list."""
        _, user_headers = user_context

        response = client.get("/api/bookings/me", headers=user_headers)

        assert response.status_code == 200
        assert response.json() == {"bookings": []}

    def test_get_my_bookings_returns_only_authenticated_users_bookings_with_event_details(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Logged-in user sees only their own bookings enriched with event metadata."""
        user_id, user_headers = user_context
        _, other_headers = _seed_user(role="user", email="other@cancel.test", name="Pradip")

        event_1 = _create_event(
            client, admin_headers, event_code="EVT-ME-1", ticket_price=400.00, seats_available=20
        )
        event_2 = _create_event(
            client, admin_headers, event_code="EVT-ME-2", ticket_price=750.00, seats_available=15
        )

        b1 = _book_tickets(client, user_headers, event_1["id"], tickets=2)
        b2 = _book_tickets(client, user_headers, event_2["id"], tickets=3)
        other_booking = _book_tickets(client, other_headers, event_1["id"], tickets=1)

        response = client.get("/api/bookings/me", headers=user_headers)

        assert response.status_code == 200
        bookings = response.json()["bookings"]
        assert len(bookings) == 2
        returned_ids = {item["id"] for item in bookings}
        assert returned_ids == {b1["id"], b2["id"]}
        assert other_booking["id"] not in returned_ids

        by_id = {item["id"]: item for item in bookings}
        assert by_id[b1["id"]]["userId"] == user_id
        assert by_id[b1["id"]]["tickets"] == 2
        assert float(by_id[b1["id"]]["totalPrice"]) == pytest.approx(800.00)
        assert by_id[b1["id"]]["status"] == "confirmed"
        assert by_id[b1["id"]]["event"]["eventCode"] == "EVT-ME-1"
        assert by_id[b1["id"]]["event"]["name"] == "Arijit Singh Live"

        assert float(by_id[b2["id"]]["totalPrice"]) == pytest.approx(2250.00)
        assert by_id[b2["id"]]["event"]["eventCode"] == "EVT-ME-2"

    def test_get_my_bookings_requires_authentication(self, client: TestClient) -> None:
        """Unauthenticated GET /api/bookings/me returns 401 UNAUTHORIZED."""
        response = client.get("/api/bookings/me")

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_get_my_bookings_shows_both_confirmed_and_cancelled_and_handles_deleted_event(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Confirmed/cancelled statuses persist accurately; deleted event cascades cleanly."""
        _, user_headers = user_context
        e1 = _create_event(client, admin_headers, event_code="EVT-MIX-1", seats_available=10)
        e2 = _create_event(client, admin_headers, event_code="EVT-MIX-2", seats_available=10)

        b1 = _book_tickets(client, user_headers, e1["id"], tickets=2)
        b2 = _book_tickets(client, user_headers, e2["id"], tickets=1)
        cancel_res = client.post(f"/api/bookings/{b1['id']}/cancel", headers=user_headers)
        assert cancel_res.status_code == 200

        res = client.get("/api/bookings/me", headers=user_headers)
        assert res.status_code == 200
        status_map = {item["id"]: item for item in res.json()["bookings"]}
        assert status_map[b1["id"]]["status"] == "cancelled"
        assert status_map[b1["id"]]["cancelledAt"] is not None
        assert status_map[b2["id"]]["status"] == "confirmed"
        assert status_map[b2["id"]]["cancelledAt"] is None

        # Deleting event e2 cascades cleanly without leaving orphaned bookings
        del_res = client.delete(f"/api/events/{e2['id']}", headers=admin_headers)
        assert del_res.status_code == 204
        after_del = client.get("/api/bookings/me", headers=user_headers)
        assert after_del.status_code == 200
        assert [item["id"] for item in after_del.json()["bookings"]] == [b1["id"]]


class TestCancelBookingValid:
    """Case 1 & Case 2A: Valid booking cancellation before event start."""

    def test_user_cancels_booking_before_event_starts_and_returns_seats(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Case 1: Cancelling before event start marks cancelled and restores seats."""
        _, user_headers = user_context
        event = _create_event(client, admin_headers, seats_available=10)
        booking = _book_tickets(client, user_headers, event["id"], tickets=3)

        response = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=user_headers,
        )

        assert response.status_code == 200
        cancelled = response.json()["booking"]
        assert cancelled["id"] == booking["id"]
        assert cancelled["status"] == "cancelled"
        assert cancelled["cancelledAt"] is not None

        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            db_booking = db.scalar(select(Booking).where(Booking.id == booking["id"]))
            assert db_event is not None and db_booking is not None
            assert db_event.seats_available == 10
            assert db_booking.status == "cancelled"
            assert db_booking.cancelled_at is not None

    def test_cancelled_seats_become_bookable_again(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Cancelling a sell-out booking frees seats for another user to book."""
        _, user_a_headers = user_context
        _, user_b_headers = _seed_user(role="user", email="second@cancel.test", name="Pradip")
        event = _create_event(client, admin_headers, seats_available=4)
        booking = _book_tickets(client, user_a_headers, event["id"], tickets=4)

        cancel_res = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=user_a_headers,
        )
        assert cancel_res.status_code == 200

        rebook_res = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 4},
            headers=user_b_headers,
        )
        assert rebook_res.status_code == 201

    def test_user_cancels_one_second_before_event_starts_succeeds(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """Case 2A: Server evaluating at 11:59:59 for 12:00:00 event (1s gap) succeeds."""
        _, user_headers = user_context
        event_start = datetime(2027, 6, 15, 12, 0, 0, tzinfo=UTC)
        event = _create_event(
            client,
            admin_headers,
            event_code="EVT-1S-BEFORE",
            date_time=event_start.isoformat(),
            seats_available=8,
        )
        booking = _book_tickets(client, user_headers, event["id"], tickets=2)

        monkeypatch.setattr(
            booking_service,
            "utc_now",
            lambda: datetime(2027, 6, 15, 11, 59, 59, tzinfo=UTC),
        )

        response = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=user_headers,
        )

        assert response.status_code == 200
        assert response.json()["booking"]["status"] == "cancelled"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 8


class TestCancelBookingTimingFailures:
    """Case 2B & Case 3: Exact start time, 1s late arrival, and post-start rejections."""

    @pytest.mark.parametrize(
        "server_arrival_time",
        [
            datetime(2027, 6, 15, 12, 0, 0, tzinfo=UTC),
            datetime(2027, 6, 15, 12, 0, 1, tzinfo=UTC),
        ],
    )
    def test_cancel_arriving_at_exact_start_or_one_second_late_returns_409(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
        monkeypatch: pytest.MonkeyPatch,
        server_arrival_time: datetime,
    ) -> None:
        """Case 2B: Request initiated at 11:59:59 arriving at 12:00:00 or 12:00:01 fails."""
        _, user_headers = user_context
        event_start = datetime(2027, 6, 15, 12, 0, 0, tzinfo=UTC)
        event = _create_event(
            client,
            admin_headers,
            event_code=f"EVT-LAG-{server_arrival_time.second}",
            date_time=event_start.isoformat(),
            seats_available=10,
        )
        booking = _book_tickets(client, user_headers, event["id"], tickets=3)

        monkeypatch.setattr(booking_service, "utc_now", lambda: server_arrival_time)

        response = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=user_headers,
        )

        assert response.status_code == 409
        assert response.json()["error"]["code"] == "EVENT_ALREADY_STARTED"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            db_booking = db.scalar(select(Booking).where(Booking.id == booking["id"]))
            assert db_event is not None and db_booking is not None
            assert db_event.seats_available == 7
            assert db_booking.status == "confirmed"

    def test_user_cancels_after_event_started_returns_409(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Case 3: Cancelling well after event start fails with 409 EVENT_ALREADY_STARTED."""
        _, user_headers = user_context
        event = _create_event(client, admin_headers, seats_available=10)
        booking = _book_tickets(client, user_headers, event["id"], tickets=2)

        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            db_event.date_time = datetime.now(UTC) - timedelta(hours=2)
            db.commit()

        response = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=user_headers,
        )

        assert response.status_code == 409
        assert response.json()["error"]["code"] == "EVENT_ALREADY_STARTED"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            db_booking = db.scalar(select(Booking).where(Booking.id == booking["id"]))
            assert db_event is not None and db_booking is not None
            assert db_event.seats_available == 8
            assert db_booking.status == "confirmed"


class TestCancelBookingRulesAndAuth:
    """BR-5 double-cancel prevention, ownership enforcement, 404, and 401 checks."""

    def test_booking_cannot_be_cancelled_twice(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """BR-5: Second cancel on an already-cancelled booking fails with 409."""
        _, user_headers = user_context
        event = _create_event(client, admin_headers, seats_available=10)
        booking = _book_tickets(client, user_headers, event["id"], tickets=3)

        first = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
        second = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)

        assert first.status_code == 200
        assert second.status_code == 409
        assert second.json()["error"]["code"] == "BOOKING_ALREADY_CANCELLED"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 10

    def test_other_user_cannot_cancel_someones_booking(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """BR-5: Another standard user attempting to cancel receives 403."""
        _, owner_headers = user_context
        _, intruder_headers = _seed_user(role="user", email="intruder@cancel.test", name="Hacker")
        event = _create_event(client, admin_headers, seats_available=10)
        booking = _book_tickets(client, owner_headers, event["id"], tickets=2)

        response = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=intruder_headers,
        )

        assert response.status_code == 403
        assert response.json()["error"]["code"] == "BOOKING_OWNERSHIP_REQUIRED"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            db_booking = db.scalar(select(Booking).where(Booking.id == booking["id"]))
            assert db_event is not None and db_booking is not None
            assert db_event.seats_available == 8
            assert db_booking.status == "confirmed"

    def test_admin_cannot_cancel_another_users_booking(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """BR-5: Only the user who created the booking can cancel it (not even Admin)."""
        _, owner_headers = user_context
        event = _create_event(client, admin_headers, seats_available=10)
        booking = _book_tickets(client, owner_headers, event["id"], tickets=2)

        response = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=admin_headers,
        )

        assert response.status_code == 403
        assert response.json()["error"]["code"] == "BOOKING_OWNERSHIP_REQUIRED"

    def test_cancel_nonexistent_booking_returns_404(
        self, client: TestClient, user_context: tuple[str, dict[str, str]]
    ) -> None:
        """Cancelling unknown booking ID returns 404 BOOKING_NOT_FOUND."""
        _, user_headers = user_context

        response = client.post(
            "/api/bookings/nonexistent-booking-id/cancel",
            headers=user_headers,
        )

        assert response.status_code == 404
        assert response.json()["error"]["code"] == "BOOKING_NOT_FOUND"

    def test_cancel_without_auth_returns_401(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Unauthenticated cancel request fails with 401 UNAUTHORIZED."""
        _, owner_headers = user_context
        event = _create_event(client, admin_headers, seats_available=10)
        booking = _book_tickets(client, owner_headers, event["id"], tickets=1)

        response = client.post(f"/api/bookings/{booking['id']}/cancel")

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_cancel_booking_concurrent_race_guard_raises_already_cancelled(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """Concurrent double-cancel losing update raises BookingAlreadyCancelledError."""
        user_id, user_headers = user_context
        event = _create_event(client, admin_headers, event_code="EVT-RACE-CAN", seats_available=10)
        booking = _book_tickets(client, user_headers, event["id"], tickets=2)

        with db_module.SessionLocal() as db:
            monkeypatch.setattr(
                db, "execute", lambda *_args, **_kwargs: SimpleNamespace(rowcount=0)
            )
            with pytest.raises(BookingAlreadyCancelledError):
                booking_service.cancel_booking(
                    db, user_id=user_id, booking_id=booking["id"]
                )
