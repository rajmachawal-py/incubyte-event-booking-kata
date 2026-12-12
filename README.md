# EventPulse — Event Ticket Booking System (Incubyte TDD Kata)

A full-stack **Event Ticket Booking System** engineered with **FastAPI**, **SQLAlchemy**, **persistent SQLite** (PostgreSQL-compatible via `DATABASE_URL`), **JWT Role-Based Access Control (`user` / `admin`)**, and a **React + Vite + Tailwind CSS** SPA—built strictly using **Red-Green-Refactor TDD**.

---

## Project Overview & Architecture

### Backend Layered Architecture (`backend/app/`)
The backend follows SOLID principles with clear separation of concerns:

```text
HTTP Request
   │
   ▼
api/          (Thin FastAPI routers + JWT/RBAC dependencies in deps.py)
   │
   ▼
services/     (Domain rules, seat layout validation, UTC normalization & exceptions)
   │
   ▼
repositories/ (SQLAlchemy queries, eager loading & with_for_update() locks)
   │
   ▼
models/       (ORM entities: User, Event, Booking + UTCDateTime TypeDecorator)
```

- **Database & Concurrency Safety:**
  - Configured in `backend/app/database.py` using persistent file-based SQLite (`sqlite:///./event_booking.db`, overridable via `DATABASE_URL`, with in-memory DBs explicitly rejected by `backend/app/config.py`). Includes automatic schema column checks (`_ensure_legacy_columns`) for zero-downtime upgrades on existing local databases.
  - Ticket booking, seat additions, interactive movie seat locking, and cancellations execute inside `atomic_write_transaction`, combining SQLAlchemy `with_for_update()` row-level locking with SQLite `BEGIN IMMEDIATE`, `PRAGMA journal_mode=WAL`, and `PRAGMA busy_timeout=30000` so concurrent requests serialize cleanly without overselling or double-booking seats.
- **Timezone Safety:** `UTCDateTime` in `backend/app/models/event.py` guarantees all persisted timestamps are stored in UTC and returned timezone-aware across both SQLite and PostgreSQL.

### Frontend Architecture (`frontend/src/`)
- **Design System:** Styled with `Inter` for UI/headings and `JetBrains Mono` for event codes, booking references, seat labels, and `tabular-nums` pricing/counters over a slate-neutral palette (`#F8FAFC` canvas, `#FFFFFF` cards, `#0F766E` emerald/teal accents), frosted-glass sticky navigation, skeleton shimmer loading states, and `prefers-reduced-motion` support.
- **API Client & Auth State:** `api/client.js` attaches `Authorization: Bearer <token>` automatically and handles `401` auto-logout via `AuthContext.jsx`.
- **Pages & Components:**
  - **Auth & Navigation:** `Navbar.jsx`, `LoginPage.jsx` (with one-click demo credential pills), `RegisterPage.jsx`, `AuthLayout.jsx`, `FormAlert.jsx`.
  - **Discovery & Booking:** `EventsDashboard.jsx` (hero metrics bar, conditional *Filling Fast* spotlight, category filter pills, and collapsible **Filters** toggle drawer with active badge), `EventFilters.jsx`, `EventCard.jsx` (`remaining / total` seat capacity progress bar), `CategoryBadge.jsx`, `BookingModal.jsx`, `CinemaSeatMap.jsx` (interactive seat selector for `Movies`), `Modal.jsx`, and `utils/seatLayout.js`.
  - **User Reservations:** `MyBookingsPage.jsx` (grouped into *Active & Confirmed* vs. *Past & Cancelled*, displaying locked totals, movie seat badges, and inline cancel confirmation).
  - **Admin Management:** `AdminDashboard.jsx` (4 KPI cards, capacity progress bars, inline delete/add-seats actions) and `AdminEventModal.jsx`.

---

## Features & Business Rules Enforced

- **Authentication & RBAC:**
  - `POST /api/auth/register` — Registers `user` (default) or `admin` accounts with bcrypt hashing and rejects duplicate emails (`409 Conflict`).
  - `POST /api/auth/login` — Issues JWT bearer tokens alongside user profile and `role`.
  - Protected routes enforce `get_current_user` (`401`) and `require_admin` (`403`).
- **Event Management & Search:**
  - `POST /api/events` (Admin only) — Supports optional `total_seats` (defaults to `seats_available`), validates `seats_available <= total_seats`, and rejects duplicate `event_code` (`409 Conflict`).
  - `GET /api/events` — Returns upcoming events (`date_time > current_utc_time`) ordered chronologically with `seats_available` and `total_seats`.
  - `GET /api/events/search` — Case-insensitive `category` filtering across `Movies`, `Concert`, `Sports`, `Conference`, `Theatre`, and `Comedy`, plus `name`, `venue`, `start_date`, `end_date`, `min_price`, and `max_price`.
  - `GET /api/events/{event_id}/seats` — Returns `event_id`, `category`, `total_seats`, `seats_available`, and currently reserved `booked_seats` from confirmed bookings.
  - `PUT /api/events/{event_id}` (Admin only) — Updates event fields while preventing `event_code` collisions (`409 Conflict`).
  - `DELETE /api/events/{event_id}` (Admin only).
- **Booking, Interactive Movie Seats & Cancellation Invariants:**
  - `POST /api/events/{event_id}/book` — Supports both quantity-only (`{"tickets": N}`) and seat-specific (`{"tickets": N, "seat_numbers": ["A1", "A2"]}`) bookings. Validates positive whole-number tickets, seat layout bounds, duplicate selections (`400`), and seat conflicts (`409 Conflict`), rejects past events or insufficient capacity, atomically decrements `seats_available`, and locks `total_price = ticket_price * tickets` at booking time.
  - `POST /api/events/{event_id}/add-seats` (Admin only) — Atomically increments both `seats_available` and `total_seats`.
  - `GET /api/bookings/me` — Returns the authenticated user's bookings with nested event details and `booked_seats`, newest first.
  - `POST /api/bookings/{booking_id}/cancel` — Owner-only cancellation strictly before `event.date_time`, prevents double-cancellation (`400`), marks `status = "cancelled"`, restores `tickets` to `seats_available`, and frees any associated `booked_seats`.

---

## Setup & Run Instructions

### Option 1: Docker Compose (Single Command)

Ensure Docker Desktop / Docker Engine is running, then from the repository root:

```bash
docker compose up --build
```

- **Frontend UI:** `http://localhost:5173`
- **Backend API & Swagger Docs:** `http://localhost:8000/docs`
- **Persistence:** SQLite database stored in the `backend_data` Docker volume (`/app/data/event_booking.db`) and automatically seeded on container startup via `python -m app.seed`.

### Option 2: Local Development Setup (Windows PowerShell)

#### 1. Backend Setup, Seed & Server
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt

Set-Location backend
..\.venv\Scripts\python.exe -m app.seed
..\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

#### 2. Frontend Setup & Dev Server (second terminal)
```powershell
Set-Location frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Demo Credentials (Seeded by `backend/app/seed.py`)

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@incubyte.co` | `Admin@123` |
| **User** | `user@incubyte.co` | `User@123` |

*(You can also click **Fill Demo User** or **Fill Demo Admin** directly on the `/login` screen.)*

Seeded demo events cover all 6 categories (`Movies` `95 / 120`, `Concert` `120 / 150`, `Sports` `2 / 120` low-seat, `Conference` `250 / 300`, `Theatre` `0 / 80` sold-out, and `Comedy` `40 / 100` past event).

---

## Test Suite & Coverage Report

### Backend (`pytest -v --cov=app --cov-report=term-missing` in `backend/`)

**Result:** **76 passed** (`test_auth.py`, `test_events.py`, `test_bookings.py`, `test_concurrency.py`) — **96% total coverage**:

```text
Name                               Stmts   Miss  Cover   Missing
----------------------------------------------------------------
app\__init__.py                        0      0   100%
app\api\__init__.py                    0      0   100%
app\api\auth.py                       16      0   100%
app\api\bookings.py                   18      0   100%
app\api\deps.py                       32      0   100%
app\api\events.py                     40      0   100%
app\config.py                         20      1    95%   27
app\database.py                       56      3    95%   48-51, 58
app\exceptions.py                     51      1    98%   62
app\main.py                           25      0   100%
app\models\__init__.py                 4      0   100%
app\models\booking.py                 23      0   100%
app\models\event.py                   36      4    89%   18, 20, 25, 28
app\models\user.py                    15      0   100%
app\repositories\__init__.py           0      0   100%
app\repositories\booking_repo.py      27      1    96%   61
app\repositories\event_repo.py        51      3    94%   70-72
app\repositories\user_repo.py         21      3    86%   40-42
app\schemas\__init__.py                0      0   100%
app\schemas\auth.py                   27      1    96%   20
app\schemas\booking.py                21      0   100%
app\schemas\event.py                  45      0   100%
app\seed.py                           34      8    76%   110-111, 122-127, 131
app\services\__init__.py               0      0   100%
app\services\auth_service.py          47      0   100%
app\services\booking_service.py       83      1    99%   41
app\services\event_service.py         52      4    92%   13, 101, 108-109
app\services\seat_layout.py           33      1    97%   15
----------------------------------------------------------------
TOTAL                                777     31    96%
```

### Frontend (`npm test` & `npm run build` in `frontend/`)

**Result:** **5 test files passed, 21 tests passed** (`AuthFlow.test.jsx`, `EventCard.test.jsx`, `BookingModal.test.jsx`, `MyBookingsPage.test.jsx`, `AdminDashboard.test.jsx`), and `vite build` compiled cleanly:

```text
 ✓ src/__tests__/MyBookingsPage.test.jsx (2 tests)
 ✓ src/__tests__/BookingModal.test.jsx (4 tests)
 ✓ src/__tests__/EventCard.test.jsx (7 tests)
 ✓ src/__tests__/AuthFlow.test.jsx (6 tests)
 ✓ src/__tests__/AdminDashboard.test.jsx (2 tests)

 Test Files  5 passed (5)
      Tests  21 passed (21)
```

---

## CI/CD Pipeline

GitHub Actions workflow in [.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every `push` and `pull_request` to `main`:
- **Backend job:** Python 3.12, installs `backend/requirements.txt`, executes `pytest -v --cov=app --cov-report=term-missing`.
- **Frontend job:** Node.js 20, runs `npm ci`, `npm test`, and `npm run build`.

---

## My AI Usage

- **Tools Used:**
  - **Google Antigravity IDE** (with Incubyte's `bee` skills and the custom `tdd-cycle` skill enforcing Red-Green-Refactor commits and `Co-authored-by` trailers).
  - **Google Gemini** (for initial specification breakdown, architecture planning, and phased TDD prompt design).
- **How They Were Used:**
  - Structured the project into vertical implementation slices, preserving thin FastAPI routes, isolated `services/` and `repositories/`, and clean React component boundaries.
  - Authored failing **Red** tests before every backend endpoint, business rule, concurrency invariant (`with_for_update()` / `BEGIN IMMEDIATE`), interactive movie seat map feature, and React component, followed by minimal **Green** implementations and **Refactor** passes.
  - Designed multi-threaded `TestClient` + `threading.Barrier` concurrency tests to verify zero overselling and single-winner guarantees on overlapping movie seat requests.
  - Configured GitHub Actions CI, multi-stage Dockerfiles, `docker-compose.yml`, and project documentation.
- **Reflection on Workflow Impact:**
  - Combining spec-driven TDD skills with AI accelerated boilerplate generation and broadened edge-case coverage (non-integer/boolean ticket rejections, past-event cancellation blocks, `409` duplicate `event_code` and seat-conflict handling, and accessible keyboard/contrast standards).
  - Human review of diffs and runtime behavior remained essential—particularly for verifying SQLAlchemy `autobegin` interaction with SQLite `BEGIN IMMEDIATE`, backward-compatible schema upgrades on persistent local SQLite databases, timezone-aware `UTCDateTime` round-trips, and React hook ordering/state transitions.
