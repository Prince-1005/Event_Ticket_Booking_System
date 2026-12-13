# TICKET//00 — Event Ticket Booking System

Full-stack **Event Ticket Booking System** engineered with **Spec-Driven Development (SDD)** ([SPEC.md](SPEC.md)) and **Test-Driven Development (TDD: Red → Green → Refactor)**.

- **Backend**: Python + FastAPI + SQLAlchemy + PostgreSQL (Neon-ready, Render-hosted)
- **Frontend**: React 19 + TypeScript + Tailwind CSS + Framer Motion (Cloudflare Pages-ready)
- **Design System**: Functional Brutalist Event Terminal (`Paper` / `Void` themes, unified `EventPosterTile` primitive, native accessible `<dialog>` workflows, and reduced-motion compliance)

---

## Specification Verification Matrix ([SPEC.md](SPEC.md))

| Area | Implemented Capabilities | Status |
| --- | --- | --- |
| **Authentication (`BR-8`, `3.1`)** | `POST /api/auth/register` (normalized lowercase email, password complexity policy, forced `user` role, `409 DUPLICATE_EMAIL`), `POST /api/auth/login` (Argon2 verification, HS256 JWT) | Verified |
| **Events Discovery (`BR-3`, `3.2`)** | `GET /api/events` (upcoming sorted ascending by `dateTime`), `GET /api/events/search` (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, wildcard escaping, range validation) | Verified |
| **Bookings & Cancellation (`BR-2`, `BR-4`, `BR-5`, `BR-6`, `BR-10`, `3.3`)** | `POST /api/events/:id/book` (atomic seat decrement, `totalPrice` snapshot, `402 PAYMENT_REQUIRED`, `409 INSUFFICIENT_SEATS`, `409 PAST_EVENT_NOT_BOOKABLE`), `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` (owner-only, strictly before start time, atomic seat restore, `409 BOOKING_ALREADY_CANCELLED`) | Verified |
| **Admin Management (`BR-1`, `BR-9`)** | `POST /api/events` (single `dateTime` or atomic multi-date `dateTimes`, unique `eventCode`), `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats` (`seats >= 1`) | Verified |
| **Frontend SPA (`BR-7`)** | Protected routing redirects, Search & Filter strips + Mobile Bottom Sheet, Event Detail + sticky mobile CTA, Ticket Quantity Selector, 8-stage Ticket Pass confirmation, `My Bookings` tabs (`Upcoming`, `Past`, `Cancelled`), Admin Control Center CRUD | Verified |

---

## Screenshots

### Brutalist Editorial Hero (`Paper` Theme)
![Homepage Hero Composition](Docs/screenshots/01_hero_paper.png)

### Admin Event Control Center (`EVENT CONTROL CENTER`)
![Admin Control Center](Docs/screenshots/02_admin_control_center.png)

### Ticket Confirmation Modal Pass & Mobile Event Index (`375px`)
![Booking Ticket Confirmation Modal](Docs/screenshots/03_booking_ticket_confirmed.png)
![Mobile Event Discovery Index](Docs/screenshots/04_mobile_event_index.png)

---

## Setup Instructions

### 1. Backend (FastAPI + PostgreSQL / SQLite)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
```

Configure environment variables (e.g., `.env` inside `backend/`):
- `DATABASE_URL`: Neon PostgreSQL connection string (`postgresql://...`, automatically normalized to `postgresql+psycopg://...`; defaults to local SQLite `sqlite:///./event_booking.db` if omitted)
- `JWT_SECRET_KEY`: High-entropy signing secret (at least 32 characters)
- `CORS_ORIGINS`: Comma-separated allowed origins (default: `http://localhost:5173,http://127.0.0.1:5173`)

Run backend server locally:

```bash
uvicorn app.main:app --reload --port 8000
```

Health check probe for Render: `GET /health` → `{"status": "ok"}`.

### 2. Frontend (React + Vite + Tailwind CSS)

```bash
cd frontend
npm install
npm run dev
```

Vite dev server runs on `http://localhost:5173` and proxies `/api/*` and `/health` to `http://127.0.0.1:8000`.
An offline **DEMO / LIVE API** switcher is also available in the header for instant standalone inspection when the backend is offline.

#### Deployment Notes
- **Render (Backend)**: Deploy `backend/` with `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, setting `DATABASE_URL` (Neon Postgres URL), `JWT_SECRET_KEY`, and `CORS_ORIGINS` (your Cloudflare Pages URL).
- **Cloudflare Pages (Frontend)**: Build directory `frontend/dist` (`npm run build`), setting `VITE_API_BASE_URL` to your Render backend URL. SPA fallback routing is configured in [frontend/public/_redirects](frontend/public/_redirects).

---

## Test Report

| Suite | Command | Scope & Result |
| --- | --- | --- |
| **Backend Unit & API (`pytest`)** | `pytest --cov=app --cov-report=term-missing` | **239 passed**, **99% coverage** across `app/` |
| **Backend Lint (`ruff`)** | `ruff check .` | **Passed** (0 errors) |
| **Backend Types (`mypy`)** | `mypy app` | **Passed** (0 issues across 25 source files) |
| **Frontend Types (`tsc`)** | `npm run typecheck` | **Passed** (0 errors) |
| **Frontend Integration (`vitest`)** | `npm test` | **5/5 passed** (`src/test/App.test.tsx`) |
| **Frontend Production Build** | `npm run build` | **Built cleanly** (`dist/`) |
| **Full-Stack E2E (`playwright`)** | `npm run test:e2e` | **5/5 passed** against live FastAPI + Chromium (`frontend/e2e/full_stack.spec.ts`) |

---

## My AI Usage

- **AI Assistant Used**: **Google Antigravity** (sessions archived unedited in [prompts/antigravity_session_de2f2cea.jsonl](prompts/antigravity_session_de2f2cea.jsonl)).
- **How AI Assisted**:
  1. Synthesized the assessment PDF requirements into [SPEC.md](SPEC.md) (data models, REST endpoints, unified error envelopes, and business rules `BR-1`–`BR-10`).
  2. Practiced strict Red → Green → Refactor TDD across backend auth, events CRUD, booking concurrency/payment guards, cancellation, and search endpoints, reflected incrementally in Git commits with `Co-authored-by:` trailers.
  3. Architected the Brutalist React SPA design system (`src/design-system/tokens.ts`), unified UI primitives, accessibility & dialog semantics, Vitest tests, and Playwright full-stack E2E tests.
- **Verification & Human Oversight**: Reviewed all specifications, security rules (role assignment, ownership enforcement, atomic transactions), ran full backend (`pytest`, `ruff`, `mypy`) and frontend (`tsc`, `vitest`, `vite build`, Playwright E2E) suites locally, and visually audited Playwright screenshots across desktop and mobile (`375px`) before committing and pushing.
