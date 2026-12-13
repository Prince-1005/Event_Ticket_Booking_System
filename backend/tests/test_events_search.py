"""TDD tests for Part 3 Task 3: Upcoming Events Listing & Search."""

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
from app.schemas.event import parse_event_search_params


@pytest.fixture()
def client() -> Iterator[TestClient]:
    """Provide a FastAPI test client with isolated database state."""
    with TestClient(app) as test_client:
        yield test_client


def _seed_user(*, role: str, email: str, name: str = "Test User") -> dict[str, str]:
    """Create a user and return Authorization Bearer headers."""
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
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers() -> dict[str, str]:
    """Return Bearer headers for an authenticated admin user."""
    return _seed_user(role="admin", email="admin@search.test", name="Admin")


@pytest.fixture()
def user_headers() -> dict[str, str]:
    """Return Bearer headers for an authenticated standard user."""
    return _seed_user(role="user", email="user@search.test", name="Prashant")


def _future_iso(days: int, hours: int = 0) -> str:
    """Return an ISO-8601 UTC timestamp strictly in the future."""
    return (datetime.now(UTC) + timedelta(days=days, hours=hours)).isoformat()


def _create_event(
    client: TestClient,
    admin_headers: dict[str, str],
    *,
    event_code: str,
    name: str,
    venue: str,
    category: str,
    date_time: str,
    ticket_price: float,
    seats_available: int = 100,
) -> dict:
    """Create an event via Admin API and return its payload."""
    res = client.post(
        "/api/events",
        json={
            "eventCode": event_code,
            "name": name,
            "venue": venue,
            "category": category,
            "dateTime": date_time,
            "ticketPrice": ticket_price,
            "seatsAvailable": seats_available,
        },
        headers=admin_headers,
    )
    assert res.status_code == 201
    return res.json()["event"]


def _seed_diverse_catalog(
    client: TestClient, admin_headers: dict[str, str]
) -> dict[str, dict]:
    """Create upcoming events across categories, prices, venues, and a past event."""
    e_far = _create_event(
        client,
        admin_headers,
        event_code="EVT-CAT-03",
        name="IPL Cricket Finals",
        venue="Wankhede Stadium",
        category="sports",
        date_time=_future_iso(days=40),
        ticket_price=2500.00,
        seats_available=200,
    )
    e_soon = _create_event(
        client,
        admin_headers,
        event_code="EVT-CAT-01",
        name="Coldplay Live in Mumbai",
        venue="DY Patil Stadium",
        category="concert",
        date_time=_future_iso(days=5),
        ticket_price=1500.00,
        seats_available=150,
    )
    e_mid = _create_event(
        client,
        admin_headers,
        event_code="EVT-CAT-02",
        name="PyCon India Conference",
        venue="Bengaluru Expo Hall",
        category="conference",
        date_time=_future_iso(days=20),
        ticket_price=800.00,
        seats_available=300,
    )
    e_soldout = _create_event(
        client,
        admin_headers,
        event_code="EVT-CAT-04",
        name="Hamlet Theatre Night",
        venue="Prithvi Theatre",
        category="theatre",
        date_time=_future_iso(days=12),
        ticket_price=500.00,
        seats_available=10,
    )
    with db_module.SessionLocal() as db:
        soldout_row = db.scalar(select(Event).where(Event.id == e_soldout["id"]))
        assert soldout_row is not None
        soldout_row.seats_available = 0
        db.commit()

    e_past = _create_event(
        client,
        admin_headers,
        event_code="EVT-PAST-01",
        name="Coldplay Past Show",
        venue="DY Patil Stadium",
        category="concert",
        date_time=_future_iso(days=3),
        ticket_price=1200.00,
        seats_available=50,
    )
    with db_module.SessionLocal() as db:
        past_row = db.scalar(select(Event).where(Event.id == e_past["id"]))
        assert past_row is not None
        past_row.date_time = datetime.now(UTC) - timedelta(days=2)
        db.commit()

    return {
        "soon": e_soon,
        "soldout": e_soldout,
        "mid": e_mid,
        "far": e_far,
        "past": e_past,
    }


class TestListUpcomingEvents:
    """GET /api/events listing, sorting, past exclusion, and auth."""

    def test_list_events_returns_empty_list_when_none_exist(
        self, client: TestClient, user_headers: dict[str, str]
    ) -> None:
        """Authenticated user receives 200 and empty events list initially."""
        response = client.get("/api/events", headers=user_headers)

        assert response.status_code == 200
        assert response.json() == {"events": []}

    def test_list_events_returns_upcoming_sorted_ascending_excluding_past(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
    ) -> None:
        """Only upcoming events (including sold-out) are returned, ordered soonest first."""
        catalog = _seed_diverse_catalog(client, admin_headers)

        response = client.get("/api/events", headers=user_headers)

        assert response.status_code == 200
        events = response.json()["events"]
        returned_codes = [evt["eventCode"] for evt in events]
        assert returned_codes == [
            catalog["soon"]["eventCode"],
            catalog["soldout"]["eventCode"],
            catalog["mid"]["eventCode"],
            catalog["far"]["eventCode"],
        ]
        assert catalog["past"]["eventCode"] not in returned_codes
        assert events[1]["seatsAvailable"] == 0

    def test_list_events_requires_authentication(self, client: TestClient) -> None:
        """Unauthenticated GET /api/events returns 401 UNAUTHORIZED."""
        response = client.get("/api/events")

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"


class TestSearchEventsValid:
    """Cases 1, 2, 3 & multi-criteria filtering on GET /api/events/search."""

    def test_search_valid_event_name_partial_case_insensitive(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
    ) -> None:
        """Case 1: Searching valid partial/case-insensitive event name returns upcoming matches."""
        catalog = _seed_diverse_catalog(client, admin_headers)

        response = client.get(
            "/api/events/search",
            params={"name": "coldplay"},
            headers=user_headers,
        )

        assert response.status_code == 200
        events = response.json()["events"]
        assert [evt["eventCode"] for evt in events] == [catalog["soon"]["eventCode"]]

    def test_search_invalid_or_nonexistent_event_name_returns_empty_list(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
    ) -> None:
        """Case 2: Searching nonexistent event name returns 200 with empty list."""
        _seed_diverse_catalog(client, admin_headers)

        response = client.get(
            "/api/events/search",
            params={"name": "NonExistentShowXYZ"},
            headers=user_headers,
        )

        assert response.status_code == 200
        assert response.json() == {"events": []}

    @pytest.mark.parametrize("wildcard", ["%", "_"])
    def test_search_escapes_sql_wildcards_in_name_and_venue(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
        wildcard: str,
    ) -> None:
        """Literal SQL wildcard characters (% or _) do not act as match-all wildcards."""
        _seed_diverse_catalog(client, admin_headers)

        response = client.get(
            "/api/events/search",
            params={"name": wildcard},
            headers=user_headers,
        )

        assert response.status_code == 200
        assert response.json() == {"events": []}

    def test_search_by_selected_category_is_exact_and_case_insensitive(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
    ) -> None:
        """Case 3: Category filter matches exact category case-insensitively."""
        catalog = _seed_diverse_catalog(client, admin_headers)

        response = client.get(
            "/api/events/search",
            params={"category": "Concert"},
            headers=user_headers,
        )

        assert response.status_code == 200
        events = response.json()["events"]
        assert [evt["eventCode"] for evt in events] == [catalog["soon"]["eventCode"]]
        assert catalog["mid"]["eventCode"] not in [evt["eventCode"] for evt in events]

    def test_search_by_venue_partial_case_insensitive(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
    ) -> None:
        """Venue search matches partial venue substrings case-insensitively."""
        catalog = _seed_diverse_catalog(client, admin_headers)

        response = client.get(
            "/api/events/search",
            params={"venue": "stadium"},
            headers=user_headers,
        )

        assert response.status_code == 200
        codes = [evt["eventCode"] for evt in response.json()["events"]]
        assert codes == [catalog["soon"]["eventCode"], catalog["far"]["eventCode"]]

    def test_search_by_inclusive_price_range(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
    ) -> None:
        """Price filter includes boundary values minPrice and maxPrice."""
        catalog = _seed_diverse_catalog(client, admin_headers)

        response = client.get(
            "/api/events/search",
            params={"minPrice": 800, "maxPrice": 1500},
            headers=user_headers,
        )

        assert response.status_code == 200
        codes = [evt["eventCode"] for evt in response.json()["events"]]
        assert codes == [catalog["soon"]["eventCode"], catalog["mid"]["eventCode"]]

    def test_search_by_inclusive_date_range(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
    ) -> None:
        """Date range filter supports both ISO timestamps and YYYY-MM-DD dates."""
        catalog = _seed_diverse_catalog(client, admin_headers)
        start_date = (datetime.now(UTC) + timedelta(days=10)).strftime("%Y-%m-%d")
        end_date = (datetime.now(UTC) + timedelta(days=25)).strftime("%Y-%m-%d")

        response = client.get(
            "/api/events/search",
            params={"startDate": start_date, "endDate": end_date},
            headers=user_headers,
        )

        assert response.status_code == 200
        codes = [evt["eventCode"] for evt in response.json()["events"]]
        assert codes == [catalog["soldout"]["eventCode"], catalog["mid"]["eventCode"]]

    def test_search_with_multiple_combined_filters(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
    ) -> None:
        """Combining name, venue, category, price, and date filters applies logical AND."""
        catalog = _seed_diverse_catalog(client, admin_headers)

        response = client.get(
            "/api/events/search",
            params={
                "name": "finals",
                "venue": "wankhede",
                "category": "sports",
                "minPrice": 2000,
                "maxPrice": 3000,
                "startDate": _future_iso(days=30),
                "endDate": _future_iso(days=50),
            },
            headers=user_headers,
        )

        assert response.status_code == 200
        codes = [evt["eventCode"] for evt in response.json()["events"]]
        assert codes == [catalog["far"]["eventCode"]]


class TestSearchEventsValidationAndAuth:
    """Invalid search query ranges/formats and unauthenticated access."""

    @pytest.mark.parametrize(
        "query_params",
        [
            {"minPrice": 2000, "maxPrice": 500},
            {"minPrice": -10},
            {"maxPrice": -1},
            {"minPrice": "cheap"},
            {"maxPrice": "expensive"},
            {"startDate": _future_iso(days=30), "endDate": _future_iso(days=10)},
            {"startDate": "not-a-date"},
            {"endDate": "2027-99-99"},
        ],
    )
    def test_search_rejects_invalid_ranges_or_malformed_params(
        self,
        client: TestClient,
        user_headers: dict[str, str],
        query_params: dict[str, object],
    ) -> None:
        """Inverted ranges, negative prices, or malformed query params return 400."""
        response = client.get(
            "/api/events/search",
            params=query_params,
            headers=user_headers,
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"

    def test_search_events_requires_authentication(self, client: TestClient) -> None:
        """Unauthenticated GET /api/events/search returns 401 UNAUTHORIZED."""
        response = client.get("/api/events/search", params={"name": "Coldplay"})

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"

    def test_search_ignores_blank_query_params_and_supports_same_day_date_range(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        user_headers: dict[str, str],
    ) -> None:
        """Blank search params act as unset and same-day YYYY-MM-DD range is inclusive."""
        catalog = _seed_diverse_catalog(client, admin_headers)

        blank_res = client.get(
            "/api/events/search",
            params={
                "name": "",
                "venue": "   ",
                "category": "",
                "minPrice": "",
                "maxPrice": "  ",
                "startDate": "",
                "endDate": "",
            },
            headers=user_headers,
        )
        assert blank_res.status_code == 200
        assert len(blank_res.json()["events"]) == 4

        parsed = parse_event_search_params({"minPrice": "", "maxPrice": "  "})
        assert parsed.minPrice is None and parsed.maxPrice is None

        soon_day = (datetime.now(UTC) + timedelta(days=5)).strftime("%Y-%m-%d")
        same_day_res = client.get(
            "/api/events/search",
            params={"startDate": soon_day, "endDate": soon_day},
            headers=user_headers,
        )
        assert same_day_res.status_code == 200
        assert [e["eventCode"] for e in same_day_res.json()["events"]] == [
            catalog["soon"]["eventCode"]
        ]


def test_health_check_and_cors_preflight(client: TestClient) -> None:
    """Health probe returns 200 ok and CORS allows configured frontend origins."""
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    preflight = client.options(
        "/api/events",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "http://localhost:5173"
