"""TDD tests for Part 3 Task 1: User Ticket Booking (POST /api/events/:id/book)."""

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
    _, headers = _seed_user(role="admin", email="admin@booking.test", name="Admin")
    return headers


@pytest.fixture()
def user_context() -> tuple[str, dict[str, str]]:
    """Return (user_id, Bearer headers) for an authenticated standard user."""
    return _seed_user(role="user", email="buyer@booking.test", name="Prashant")


def _future_iso(days: int = 20) -> str:
    """Return an ISO-8601 UTC timestamp strictly in the future."""
    return (datetime.now(UTC) + timedelta(days=days)).isoformat()


def _create_event(
    client: TestClient,
    admin_headers: dict[str, str],
    *,
    event_code: str = "EVT-BOOK-001",
    ticket_price: float = 500.00,
    seats_available: int = 10,
    days_ahead: int = 20,
) -> dict:
    """Create a baseline future event via API and return its payload."""
    res = client.post(
        "/api/events",
        json={
            "eventCode": event_code,
            "name": "Symphony Live",
            "venue": "Royal Opera House",
            "category": "concert",
            "dateTime": _future_iso(days=days_ahead),
            "ticketPrice": ticket_price,
            "seatsAvailable": seats_available,
        },
        headers=admin_headers,
    )
    assert res.status_code == 201
    return res.json()["event"]


class TestUserBookingValid:
    """Cases 1, 2 & 4: Valid seat booking and payment scenarios."""

    def test_user_books_one_seat_successfully(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Case 1: Booking 1 seat when seatsAvailable > 0 creates confirmed booking."""
        user_id, user_headers = user_context
        event = _create_event(
            client, admin_headers, ticket_price=750.50, seats_available=10
        )

        response = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 1},
            headers=user_headers,
        )

        assert response.status_code == 201
        booking = response.json()["booking"]
        assert booking["id"] is not None
        assert booking["userId"] == user_id
        assert booking["eventId"] == event["id"]
        assert booking["tickets"] == 1
        assert float(booking["totalPrice"]) == pytest.approx(750.50)
        assert booking["status"] == "confirmed"
        assert "bookedAt" in booking

        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 9

    def test_user_books_multiple_seats_within_availability(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Case 2a: Booking multiple seats (tickets < seatsAvailable) decreases seats."""
        _, user_headers = user_context
        event = _create_event(
            client, admin_headers, ticket_price=400.00, seats_available=12
        )

        response = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 4},
            headers=user_headers,
        )

        assert response.status_code == 201
        booking = response.json()["booking"]
        assert booking["tickets"] == 4
        assert float(booking["totalPrice"]) == pytest.approx(1600.00)

        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 8

    def test_user_books_all_remaining_seats_boundary(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Case 2b: Booking exact remaining seats (tickets == seatsAvailable) leaves 0 seats."""
        _, user_headers = user_context
        event = _create_event(
            client, admin_headers, ticket_price=250.00, seats_available=5
        )

        response = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 5},
            headers=user_headers,
        )

        assert response.status_code == 201
        assert response.json()["booking"]["tickets"] == 5
        assert float(response.json()["booking"]["totalPrice"]) == pytest.approx(1250.00)

        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 0

    def test_user_pays_exact_seat_price_explicitly_succeeds(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Case 4: Explicit paymentConfirmed=True and full paidAmount succeeds."""
        _, user_headers = user_context
        event = _create_event(
            client, admin_headers, ticket_price=600.00, seats_available=10
        )

        response = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 3, "paymentConfirmed": True, "paidAmount": 1800.00},
            headers=user_headers,
        )

        assert response.status_code == 201
        booking = response.json()["booking"]
        assert booking["tickets"] == 3
        assert float(booking["totalPrice"]) == pytest.approx(1800.00)
        assert booking["status"] == "confirmed"

    def test_booking_computes_exact_decimal_total_price(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Fractional unit price * quantity preserves exact cent precision."""
        _, user_headers = user_context
        event = _create_event(
            client, admin_headers, ticket_price=199.99, seats_available=10
        )

        response = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 3},
            headers=user_headers,
        )

        assert response.status_code == 201
        assert float(response.json()["booking"]["totalPrice"]) == pytest.approx(599.97)

    def test_booking_snapshots_ticket_price_when_event_price_changes_later(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """BR-4: Subsequent admin ticketPrice update does not alter prior booking totalPrice."""
        _, user_headers = user_context
        event = _create_event(
            client, admin_headers, ticket_price=1000.00, seats_available=10
        )

        book_res = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 2},
            headers=user_headers,
        )
        assert book_res.status_code == 201
        booking_id = book_res.json()["booking"]["id"]
        assert float(book_res.json()["booking"]["totalPrice"]) == pytest.approx(2000.00)

        update_res = client.put(
            f"/api/events/{event['id']}",
            json={"ticketPrice": 1500.00},
            headers=admin_headers,
        )
        assert update_res.status_code == 200

        # New booking uses updated price while existing booking keeps snapshot price
        book_res_2 = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 1},
            headers=user_headers,
        )
        assert book_res_2.status_code == 201
        assert float(book_res_2.json()["booking"]["totalPrice"]) == pytest.approx(1500.00)
        assert book_res_2.json()["booking"]["id"] != booking_id


class TestUserBookingInsufficientSeats:
    """Case 3: Overbooking and sold-out rejection without altering seats."""

    def test_booking_more_than_available_seats_returns_409(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Case 3a: Requesting tickets > seatsAvailable fails with 409 INSUFFICIENT_SEATS."""
        _, user_headers = user_context
        event = _create_event(client, admin_headers, seats_available=4)

        response = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 5},
            headers=user_headers,
        )

        assert response.status_code == 409
        assert response.json()["error"]["code"] == "INSUFFICIENT_SEATS"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 4

    def test_booking_when_event_is_sold_out_returns_409(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """Case 3b: Booking 1 ticket on a sold-out event (0 seats) fails with 409."""
        _, user_headers = user_context
        event = _create_event(client, admin_headers, seats_available=2)
        first = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 2},
            headers=user_headers,
        )
        assert first.status_code == 201

        second = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 1},
            headers=user_headers,
        )

        assert second.status_code == 409
        assert second.json()["error"]["code"] == "INSUFFICIENT_SEATS"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 0

    def test_second_user_cannot_overbook_remaining_seats(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """After User A reserves seats, User B cannot exceed remaining availability."""
        _, user_a_headers = user_context
        _, user_b_headers = _seed_user(role="user", email="other@booking.test", name="Pradip")
        event = _create_event(client, admin_headers, seats_available=5)

        res_a = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 3},
            headers=user_a_headers,
        )
        assert res_a.status_code == 201

        res_b_fail = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 3},
            headers=user_b_headers,
        )
        assert res_b_fail.status_code == 409
        assert res_b_fail.json()["error"]["code"] == "INSUFFICIENT_SEATS"

        res_b_ok = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 2},
            headers=user_b_headers,
        )
        assert res_b_ok.status_code == 201


class TestUserBookingPayment:
    """Case 5: Unpaid or underpaid booking rejection without altering seats."""

    @pytest.mark.parametrize(
        "payment_fields",
        [
            {"paymentConfirmed": False},
            {"paymentConfirmed": False, "paidAmount": 1000.00},
            {"paidAmount": 0},
            {"paidAmount": 0.0},
            {"paidAmount": 999.99},
        ],
    )
    def test_unpaid_or_underpaid_booking_returns_402_and_preserves_seats(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
        payment_fields: dict[str, object],
    ) -> None:
        """Case 5: Non-payment or partial payment fails with 402 PAYMENT_REQUIRED."""
        _, user_headers = user_context
        event = _create_event(
            client, admin_headers, ticket_price=500.00, seats_available=10
        )

        payload: dict[str, object] = {"tickets": 2}
        payload.update(payment_fields)

        response = client.post(
            f"/api/events/{event['id']}/book",
            json=payload,
            headers=user_headers,
        )

        assert response.status_code == 402
        assert response.json()["error"]["code"] == "PAYMENT_REQUIRED"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 10

    @pytest.mark.parametrize(
        "bad_payment_payload",
        [
            {"tickets": 2, "paidAmount": -50},
            {"tickets": 2, "paidAmount": "free"},
            {"tickets": 2, "paidAmount": "NaN"},
            {"tickets": 2, "paidAmount": "Infinity"},
            {"tickets": 2, "paidAmount": True},
            {"tickets": 2, "paymentConfirmed": "yes"},
            {"tickets": 2, "paymentConfirmed": 1},
            {"tickets": 2, "paymentConfirmed": 0},
        ],
    )
    def test_malformed_payment_fields_return_400_and_preserve_seats(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
        bad_payment_payload: dict[str, object],
    ) -> None:
        """Malformed payment fields fail with 400 VALIDATION_ERROR without modifying seats."""
        _, user_headers = user_context
        event = _create_event(
            client, admin_headers, ticket_price=500.00, seats_available=10
        )

        response = client.post(
            f"/api/events/{event['id']}/book",
            json=bad_payment_payload,
            headers=user_headers,
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 10


class TestUserBookingValidationAndBusinessRules:
    """BR-2 invalid ticket counts, BR-3 past events, missing events, and auth checks."""

    @pytest.mark.parametrize(
        "bad_body",
        [
            {"tickets": 0},
            {"tickets": -1},
            {"tickets": -10},
            {"tickets": 1.5},
            {"tickets": "two"},
            {"tickets": None},
            {"tickets": True},
            {"tickets": False},
            {},
            [],
            None,
        ],
    )
    def test_invalid_ticket_count_returns_400_invalid_ticket_count(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
        bad_body: object,
    ) -> None:
        """BR-2: Non-whole or < 1 tickets return 400 INVALID_TICKET_COUNT; seats unchanged."""
        _, user_headers = user_context
        event = _create_event(client, admin_headers, seats_available=10)

        response = client.post(
            f"/api/events/{event['id']}/book",
            json=bad_body,
            headers=user_headers,
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "INVALID_TICKET_COUNT"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 10

    def test_booking_past_event_returns_409_past_event_not_bookable(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_context: tuple[str, dict[str, str]],
    ) -> None:
        """BR-3: Event whose dateTime has already passed cannot be booked."""
        _, user_headers = user_context
        event = _create_event(client, admin_headers, seats_available=10)
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            db_event.date_time = datetime.now(UTC) - timedelta(minutes=5)
            db.commit()

        response = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 1},
            headers=user_headers,
        )

        assert response.status_code == 409
        assert response.json()["error"]["code"] == "PAST_EVENT_NOT_BOOKABLE"
        with db_module.SessionLocal() as db:
            db_event = db.scalar(select(Event).where(Event.id == event["id"]))
            assert db_event is not None
            assert db_event.seats_available == 10

    def test_booking_nonexistent_event_returns_404(
        self, client: TestClient, user_context: tuple[str, dict[str, str]]
    ) -> None:
        """Booking a nonexistent event ID returns 404 EVENT_NOT_FOUND."""
        _, user_headers = user_context

        response = client.post(
            "/api/events/nonexistent-event-id/book",
            json={"tickets": 1},
            headers=user_headers,
        )

        assert response.status_code == 404
        assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"

    def test_booking_without_auth_returns_401(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Unauthenticated booking request fails with 401 UNAUTHORIZED."""
        event = _create_event(client, admin_headers, seats_available=10)

        response = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 1},
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_booking_with_invalid_token_returns_401(
        self, client: TestClient, admin_headers: dict[str, str]
    ) -> None:
        """Invalid JWT on booking fails with 401 UNAUTHORIZED."""
        event = _create_event(client, admin_headers, seats_available=10)

        response = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 1},
            headers={"Authorization": "Bearer invalid.jwt.token"},
        )

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"
