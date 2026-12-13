# Event Ticket Booking System — Technical Specification

> Derived from [Docs/Event Ticket Booking System Incubyte Assessment.pdf](Docs/Event%20Ticket%20Booking%20System%20Incubyte%20Assessment.pdf).
> Methodology: Spec-Driven Development (SDD) + Test-Driven Development (TDD: Red-Green-Refactor).

---

## 1. System Overview & Tech Stack

- **Architecture**: RESTful Backend API + Persistent Relational Database + React Single-Page Application (SPA).
- **Backend**: Python + FastAPI (hosted on **Render**).
- **Database**: PostgreSQL (hosted on **Neon**; persistent storage required — no in-memory database).
- **Frontend**: HTML5, CSS3, Tailwind CSS, and React SPA (hosted on **Cloudflare Pages**).
- **Authentication**: Stateless token-based authentication (JWT via `Authorization: Bearer <token>`).
- **Repository**: `https://github.com/Prince-1005/Event_Ticket_Booking_System.git`

---

## 2. Data Model

### 2.1 User
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` / `Int` (PK) | Unique user identifier |
| `name` | `String` | Required, non-empty |
| `email` | `String` | Required, unique, valid email format, normalized lowercase |
| `passwordHash` | `String` | Required, securely hashed (never exposed in responses) |
| `role` | `Enum('user', 'admin')` | Required, defaults to `'user'` on public registration |
| `createdAt` | `DateTime (UTC)` | Auto-generated |

### 2.2 Event
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` / `Int` (PK) | Unique event identifier |
| `eventCode` | `String` | Required, **unique** across all events, trimmed/non-empty |
| `name` | `String` | Required, non-empty |
| `venue` | `String` | Required, non-empty |
| `category` | `String` | Required (e.g., `concert`, `conference`, `sports`, `theatre`) |
| `dateTime` | `DateTime (UTC)` | Required, ISO-8601 timestamp (must be in the future on creation) |
| `ticketPrice` | `Decimal(10, 2)` | Required, strictly `> 0` (exact decimal or integer minor units) |
| `seatsAvailable` | `Int` | Required, whole number `>= 1` on creation (`>= 0` after bookings) |
| `createdAt` | `DateTime (UTC)` | Auto-generated |
| `updatedAt` | `DateTime (UTC)` | Auto-updated |

### 2.3 Booking
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` / `Int` (PK) | Unique booking identifier |
| `userId` | `FK -> User.id` | Required, booking owner |
| `eventId` | `FK -> Event.id` | Required, booked event |
| `tickets` | `Int` | Required, whole number `>= 1` |
| `totalPrice` | `Decimal(10, 2)` | Required, `event.ticketPrice * tickets` snapshot at booking time |
| `bookedAt` | `DateTime (UTC)` | Required, timestamp when booking was created |
| `status` | `Enum('confirmed', 'cancelled')` | Required, defaults to `'confirmed'` |
| `cancelledAt` | `DateTime (UTC)` / `Null` | Set when cancelled |

---

## 3. API Endpoints

All protected endpoints require `Authorization: Bearer <jwt>`. Missing/invalid tokens return `401`. Insufficient role/ownership returns `403`.

### 3.1 Authentication (Public)
| Method & Path | Access | Request Body | Success | Notes |
| --- | --- | --- | --- | --- |
| `POST /api/auth/register` | Public | `{ name, email, password }` | `201 Created` | Returns created user (no `passwordHash`) and/or auth token; always assigns role `user` |
| `POST /api/auth/login` | Public | `{ email, password }` | `200 OK` | Verifies credentials; returns `{ token, user }` |

### 3.2 Events (Protected)
| Method & Path | Access | Input | Success | Notes |
| --- | --- | --- | --- | --- |
| `POST /api/events` | **Admin** | `{ eventCode, name, venue, category, dateTime \| dateTimes, ticketPrice, seatsAvailable }` | `201 Created` | Enforces unique `eventCode`, future date(s), `ticketPrice > 0`, `seatsAvailable >= 1`; returns `{ event }` (single) or `{ events }` (multi-date) |
| `GET /api/events` | Auth | — | `200 OK` | Returns all **upcoming** events (`dateTime > now`), sorted ascending by `dateTime` |
| `GET /api/events/search` | Auth | Query: `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` | `200 OK` | Filters upcoming/matching events; `name`/`venue` case-insensitive partial match; `category` case-insensitive exact match; inclusive date & price bounds |
| `PUT /api/events/:id` | **Admin** | Partial or full event fields | `200 OK` | Enforces unique `eventCode` against other events |
| `DELETE /api/events/:id` | **Admin** | — | `200 OK` / `204` | Deletes event; `404` if missing |

> **Routing Note**: Register `/api/events/search` before `/api/events/:id` if a single-event `GET` route is ever added.

### 3.3 Bookings & Seat Management (Protected)
| Method & Path | Access | Request Body | Success | Notes |
| --- | --- | --- | --- | --- |
| `POST /api/events/:id/book` | Auth | `{ "tickets": 2 }` | `201 Created` | Atomically checks event is upcoming & `1 <= tickets <= seatsAvailable`, decrements `seatsAvailable`, creates `confirmed` booking |
| `POST /api/events/:id/add-seats` | **Admin** | `{ "seats": 50 }` | `200 OK` | Atomically increments `seatsAvailable` by whole number `>= 1` |
| `GET /api/bookings/me` | Auth | — | `200 OK` | Lists bookings belonging to the authenticated user (with event details, `totalPrice`, `bookedAt`, `status`) |
| `POST /api/bookings/:id/cancel` | Auth (**Owner**) | — | `200 OK` | Owner-only & before event starts; marks `cancelled` and restores `tickets` to `event.seatsAvailable` |

---

## 4. Error Envelope & Error Codes

All error responses use a consistent JSON payload:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Clear human-readable explanation",
    "details": {}
  }
}
```

| HTTP Status | Error Code | Trigger Condition |
| --- | --- | --- |
| `400 Bad Request` | `VALIDATION_ERROR` | Missing/malformed fields, negative price/seats, invalid `dateTime`, or invalid search range (`minPrice > maxPrice`, `startDate > endDate`) |
| `400 Bad Request` | `INVALID_TICKET_COUNT` | `tickets` is not a whole number or `< 1` |
| `400 Bad Request` | `INVALID_SEAT_COUNT` | `seats` on `add-seats` is not a whole number or `< 1` |
| `401 Unauthorized` | `UNAUTHORIZED` | Missing, malformed, invalid, or expired JWT |
| `401 Unauthorized` | `INVALID_CREDENTIALS` | Wrong email or password during login |
| `402 Payment Required` | `PAYMENT_REQUIRED` | Payment declined/not confirmed (`paymentConfirmed: false`) or `paidAmount < ticketPrice * tickets` |
| `403 Forbidden` | `FORBIDDEN` | Non-admin user calling an Admin-only endpoint |
| `403 Forbidden` | `BOOKING_OWNERSHIP_REQUIRED` | User attempting to cancel a booking created by another user |
| `404 Not Found` | `EVENT_NOT_FOUND` | Event `:id` does not exist |
| `404 Not Found` | `BOOKING_NOT_FOUND` | Booking `:id` does not exist |
| `409 Conflict` | `DUPLICATE_EMAIL` | Email already registered |
| `409 Conflict` | `DUPLICATE_EVENT_CODE` | Creating or updating an event with an `eventCode` already used by another event |
| `409 Conflict` | `INSUFFICIENT_SEATS` | Requested `tickets` exceeds `seatsAvailable` (seats remain unchanged) |
| `409 Conflict` | `PAST_EVENT_NOT_BOOKABLE` | Booking an event whose `dateTime <= now` |
| `409 Conflict` | `EVENT_ALREADY_STARTED` | Cancelling a booking when `event.dateTime <= now` |
| `409 Conflict` | `BOOKING_ALREADY_CANCELLED` | Attempting to cancel a booking whose status is already `cancelled` |
| `500 Internal Server Error` | `INTERNAL_ERROR` | Unexpected unhandled server failure |

---

## 5. Business Rules (Exhaustive Checklist)

1. **BR-1 — Unique Event Code**: No two events may share an `eventCode`. Both `POST /api/events` and `PUT /api/events/:id` must reject duplicates with `409 DUPLICATE_EVENT_CODE`.
2. **BR-2 — Whole-Number Ticket Count & Availability Bound**:
   - `tickets` must be an integer (whole number) `>= 1` (`400 INVALID_TICKET_COUNT` for `0`, negative, fractional, or non-numeric values).
   - `tickets` must not exceed `seatsAvailable` (`409 INSUFFICIENT_SEATS`).
   - On any rejected booking request, `seatsAvailable` **must remain unchanged**.
3. **BR-3 — No Past Events**:
   - Events whose `dateTime <= now` cannot be booked (`409 PAST_EVENT_NOT_BOOKABLE`).
   - `GET /api/events` returns only upcoming events (`dateTime > now`).
4. **BR-4 — Booking Record Integrity & Price Snapshot**:
   - Every successful booking stores: `userId`, `eventId`, `tickets`, `totalPrice` (`event.ticketPrice * tickets` evaluated at booking time), `bookedAt`, and `status` (`confirmed` or `cancelled`).
   - Subsequent admin updates to `event.ticketPrice` must **not** retroactively alter existing bookings' `totalPrice`.
5. **BR-5 — Cancellation Rules**:
   - Only the user who created the booking may cancel it (`403 BOOKING_OWNERSHIP_REQUIRED` otherwise, even for other authenticated users).
   - Cancellation is allowed only strictly before the event starts (`event.dateTime > now`; otherwise `409 EVENT_ALREADY_STARTED`).
   - Cancelling sets `status = 'cancelled'` and atomically adds `booking.tickets` back to `event.seatsAvailable`.
   - A booking cannot be cancelled twice (`409 BOOKING_ALREADY_CANCELLED`; seats must not be credited twice).
6. **BR-6 — Atomic Seat Operations**:
   - Booking seat decrement, cancellation seat restoration, and admin `add-seats` (`seats` whole number `>= 1`) must execute inside database transactions / atomic conditional updates so concurrent requests cannot oversell (`seatsAvailable >= 0` invariant).
7. **BR-7 — Frontend SPA Requirements**:
   - Built with React, HTML5, CSS3, and Tailwind CSS.
   - Registration and Login views; protected routes redirect unauthenticated users to login.
   - Upcoming Events dashboard with search & filter controls (`name`, `venue`, `category`, date range, price range).
   - "Book" action per event allowing ticket quantity selection; button **disabled** when `seatsAvailable === 0` (sold out) or `dateTime <= now` (already started).
   - "My Bookings" page displaying user bookings and a "Cancel" button shown/enabled **only** for cancellable bookings (`status === 'confirmed'` and `event.dateTime > now`).
   - Admin UI/forms for creating, updating, deleting events, and adding seats.
8. **BR-8 — User Registration & Password Policy**:
   - `name` must be non-empty after trimming; `email` must be a valid email address, normalized lowercase, and unique (`409 DUPLICATE_EMAIL` if already registered).
   - `password` must be at least 8 characters and include at least 1 uppercase letter, 1 lowercase letter, 1 digit, and 1 special character (`400 VALIDATION_ERROR` otherwise).
   - Public registration (`POST /api/auth/register`) always assigns `role = 'user'` (case-insensitive `"User"` is accepted as `"user"`, and client-supplied `"Admin"`/`"admin"` never grants admin privileges).
   - Responses must never include `password` or `passwordHash`.
9. **BR-9 — Admin Event Creation Validation & Multi-Date Support**:
   - Only authenticated `admin` users may create events (`401` if unauthenticated, `403` for non-admin).
   - `eventCode`, `name`, `venue`, and `category` must be non-empty after trimming.
   - `ticketPrice` must be strictly `> 0`; `seatsAvailable` must be a whole integer `>= 1` (rejecting booleans, floats, `0`, or negative numbers with `400 VALIDATION_ERROR`).
   - Either `dateTime` (single future ISO-8601 timestamp) or `dateTimes` (non-empty list of unique future ISO-8601 timestamps, e.g., consecutive or random dates) must be supplied—never both and never neither (`400 VALIDATION_ERROR`). All dates must be strictly in the future (`> now`).
   - Multi-date creation persists one event row per date atomically (deriving `<eventCode>-1`, `<eventCode>-2`, ... when `len(dateTimes) > 1` unless `eventCodes` are provided) and rolls back the entire batch on any validation or `409 DUPLICATE_EVENT_CODE` failure.
10. **BR-10 — Booking Payment Verification**:
    - `POST /api/events/:id/book` accepts `{ "tickets": N }` (standard contract) and optionally `paymentConfirmed` (boolean, defaults to `true`) and/or `paidAmount` (numeric).
    - If `paymentConfirmed` is explicitly `false` or `paidAmount` is provided and `< event.ticketPrice * tickets` (including `0`), booking is rejected with `402 PAYMENT_REQUIRED` and `seatsAvailable` remains unchanged.
    - If `paidAmount` is malformed/negative/non-finite/boolean, booking is rejected with `400 VALIDATION_ERROR` and `seatsAvailable` remains unchanged.

---

## 6. Process, Git & AI Compliance

- **TDD**: Write failing tests first (`Red`), implement minimal code to pass (`Green`), refactor (`Refactor`), reflected in commit history.
- **Git**: Frequent, descriptive commits on a fresh repository created after receiving the assessment.
  Example:
  ```bash
  git commit -m "feat: Implement user registration endpoint 

  Used an AI assistant to generate the initial boilerplate for the 
  controller and service, then manually added validation logic. 
  
  Co-authored-by: AI Tool Name <AI@users.noreply.github.com>"
- **AI Co-authorship**: Any AI-assisted commit includes two empty lines followed by `Co-authored-by: <AI Tool Name> <AI@users.noreply.github.com>`.
- **Raw Session Logs**: Unedited, unsummarized AI chat exports (`.md`, `.json`, `.jsonl`, `.txt`) or public share links stored in `prompts/` (credentials/PII/local paths may be redacted).
- **README**: Includes setup instructions, screenshots, test report, and mandatory `"My AI Usage"` section.
