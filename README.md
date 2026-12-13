# EventPulse — Event & Cinema Ticket Booking System

> A full-stack **Event Ticket Booking System** built with **FastAPI**, **SQLAlchemy**, **persistent SQLite** (PostgreSQL-ready via `DATABASE_URL`), **JWT Role-Based Access Control (`user` / `admin`)**, and a **React + Vite + Tailwind CSS** SPA—engineered strictly via **Red-Green-Refactor TDD**.

---

## Key Capabilities & Engineering Highlights

- **Bespoke Brand & Executive SaaS UI:** Custom geometric `BrandLogo` monogram, `Inter` + `JetBrains Mono` typography (`tabular-nums`), frosted-glass sticky navigation, split-screen architectural authentication showcase, skeleton shimmer states, and GPU-accelerated micro-transitions (`prefers-reduced-motion` compliant).
- **Interactive Event Discovery & Inspector:** Category filter pills (`Movies`, `Concert`, `Sports`, `Conference`, `Theatre`, `Comedy`), collapsible **Filters** drawer with active filter badge, conditional *Filling Fast* spotlight banner, category-accented cards with hover quick-info reveals, and click-to-inspect `EventDetailsModal`.
- **Remaining / Total Capacity Tracking:** Every event stores and displays `{seats_available} / {total_seats} seats remaining` across event cards, modals, and the Admin inventory table with color-coded progress bars.
- **Interactive Cinema Seat Map (`Movies`):** Dynamic row-column auditorium grid (`A1..A10`, `B1..B10`, ...) with curved `SCREEN` header, real-time `Available` / `Selected` / `Booked` state fetched from `GET /api/events/{id}/seats`, concurrent double-booking prevention (`409 Conflict`), and automatic seat release on cancellation.
- **Strict Concurrency & Domain Safety:** Every booking, seat top-up, and cancellation executes inside an atomic database transaction combining SQLAlchemy `with_for_update()` row-level locking with SQLite `BEGIN IMMEDIATE` and `PRAGMA journal_mode=WAL` to guarantee zero overselling under multi-threaded load.

---

## Application Screenshots

### 1. Split-Screen Authentication (`LoginPage`)
Architectural brand showcase paired with password visibility toggle and one-click **Demo User** / **Demo Admin** credential cards.

![EventPulse Split-Screen Login](screenshots/login.png)

### 2. Events Discovery Dashboard & Interactive Hover Cards (`EventsDashboard`)
Hero box-office summary, *Filling Fast* spotlight, category pills, collapsible **Filters** toggle, `Remaining / Total` capacity progress bars, and hover quick-info reveal.

![Events Discovery Dashboard](screenshots/events-dashboard.png)

### 3. Interactive Cinema Seat Map (`BookingModal` & `CinemaSeatMap`)
Real-time row-and-seat selection for `Movies` events with live `Unit Price × Quantity` breakdown and locked-price checkout.

![Interactive Cinema Seat Map Modal](screenshots/booking-modal.png)

### 4. User Reservations & Seat Badges (`MyBookingsPage`)
Grouped *Active & Confirmed* vs. *Past & Cancelled* reservations displaying locked totals, assigned cinema seat badges, and inline pre-event cancellation confirmation.

![My Bookings Page](screenshots/my-bookings.png)

### 5. Admin Role Navigation & Inventory Management (`AdminDashboard`)
Admin view with KPI summary strip, inline capacity progress bars, seat top-up modal, and event creation/editing (`AdminEventModal`).

| Admin Events View | Admin Inventory Dashboard |
| --- | --- |
| ![Events Dashboard Admin View](screenshots/events-dashboard-admin.png) | ![Admin Dashboard](screenshots/admin-dashboard.png) |

![Create New Event Modal](screenshots/admin-create-event.png)

---

## Architecture Overview

### Backend Layered Architecture (`backend/app/`)
The backend follows SOLID principles with thin HTTP route handlers and isolated domain/persistence layers:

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

- **Database & Schema Safety (`backend/app/database.py`):** Persistent file-based SQLite (`sqlite:///./event_booking.db`, overridable via `DATABASE_URL`; in-memory DBs rejected by `backend/app/config.py`), WAL mode (`busy_timeout=30000`), and idempotent column migration (`_ensure_legacy_columns`).
- **Timezone Safety (`backend/app/models/event.py`):** `UTCDateTime` `TypeDecorator` normalizes all datetimes to timezone-aware UTC across SQLite and PostgreSQL.

### Frontend Architecture (`frontend/src/`)
- **API Client & Auth State:** `api/client.js` injects `Authorization: Bearer <token>` and handles `401` auto-logout via `AuthContext.jsx`.
- **Components & Pages:**
  - **Brand & Navigation:** `BrandLogo.jsx`, `Navbar.jsx`, `Modal.jsx`, `FormAlert.jsx`.
  - **Auth:** `AuthLayout.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `PasswordField.jsx`.
  - **Discovery & Booking:** `EventsDashboard.jsx`, `EventFilters.jsx`, `EventCard.jsx`, `EventDetailsModal.jsx`, `SeatCapacityMeter.jsx`, `CategoryBadge.jsx`, `BookingModal.jsx`, `CinemaSeatMap.jsx`, plus `utils/seatLayout.js` and `utils/eventMetadata.js`.
  - **Reservations & Admin:** `MyBookingsPage.jsx`, `AdminDashboard.jsx`, `AdminEventModal.jsx`.

---

## API Contracts & Enforced Business Rules

| Domain | Endpoint | Behavior & Invariants Enforced |
| --- | --- | --- |
| **Auth** | `POST /api/auth/register` | Registers `user` (default) or `admin` with bcrypt hashing; rejects duplicate emails (`409 Conflict`). |
| **Auth** | `POST /api/auth/login` | Returns JWT access token + user profile & `role`. |
| **Events** | `POST /api/events` | Admin only (`403` for standard users); optional `total_seats` (defaults to `seats_available`); rejects duplicate `event_code` (`409 Conflict`). |
| **Events** | `GET /api/events` | Authenticated; returns upcoming events (`date_time > now_utc`) ordered chronologically with `total_seats`. |
| **Events** | `GET /api/events/search` | Authenticated; multi-parameter search (`name`, `venue`, case-insensitive `category`, `start_date`, `end_date`, `min_price`, `max_price`). |
| **Seats** | `GET /api/events/{id}/seats` | Authenticated; returns `total_seats`, `seats_available`, and `booked_seats` from confirmed bookings. |
| **Events** | `PUT /api/events/{id}` | Admin only; updates fields while guarding against colliding `event_code` (`409 Conflict`) and capacity bounds. |
| **Events** | `DELETE /api/events/{id}` | Admin only (`404` if missing). |
| **Events** | `POST /api/events/{id}/add-seats` | Admin only; atomically increments both `seats_available` and `total_seats`. |
| **Bookings** | `POST /api/events/{id}/book` | Supports quantity-only (`{"tickets": N}`) and movie seat selection (`{"tickets": N, "seat_numbers": [...]}`); enforces `1 <= tickets <= seats_available`, rejects past events (`400`), rejects invalid/duplicate seats (`400`) and already-booked seats (`409`), and snapshots `total_price`. |
| **Bookings** | `GET /api/bookings/me` | Authenticated; returns own bookings with nested event details & `booked_seats`, newest first. |
| **Bookings** | `POST /api/bookings/{id}/cancel` | Owner only (`403`), strictly before `event.date_time` (`400`), no double-cancel (`400`); restores `seats_available` and releases `booked_seats`. |

---

## Setup & Run Instructions

### Option 1: Docker Compose (Single Command)

Ensure Docker Desktop / Docker Engine is running, then from the repository root:

```bash
docker compose up --build
```

- **Frontend UI:** `http://localhost:5173`
- **Backend API & Swagger Docs:** `http://localhost:8000/docs`
- **Persistence:** SQLite database stored in the `backend_data` Docker volume (`/app/data/event_booking.db`) and automatically seeded on startup via `python -m app.seed`.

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

**Result:** **5 test files passed, 22 tests passed**, and `vite build` compiled cleanly:

```text
 ✓ src/__tests__/MyBookingsPage.test.jsx (2 tests)
 ✓ src/__tests__/BookingModal.test.jsx (4 tests)
 ✓ src/__tests__/AuthFlow.test.jsx (6 tests)
 ✓ src/__tests__/EventCard.test.jsx (8 tests)
 ✓ src/__tests__/AdminDashboard.test.jsx (2 tests)

 Test Files  5 passed (5)
      Tests  22 passed (22)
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
  - Structured the project into vertical implementation slices, preserving thin FastAPI routes, isolated `services/` and `repositories/`, and modular React components.
  - Authored failing **Red** tests before every backend endpoint, business rule, concurrency invariant (`with_for_update()` / `BEGIN IMMEDIATE`), interactive movie seat map feature, and React component, followed by minimal **Green** implementations and **Refactor** passes.
  - Designed multi-threaded `TestClient` + `threading.Barrier` concurrency tests to verify zero overselling and single-winner guarantees on overlapping movie seat requests.
  - Configured GitHub Actions CI, multi-stage Dockerfiles, `docker-compose.yml`, and project documentation.
- **Reflection on Workflow Impact:**
  - Combining spec-driven TDD skills with AI accelerated boilerplate generation and broadened edge-case coverage (non-integer/boolean ticket rejections, past-event cancellation blocks, `409` duplicate `event_code` and seat-conflict handling, and accessible keyboard/contrast standards).
  - Human review of diffs and runtime behavior remained essential—particularly for verifying SQLAlchemy `autobegin` interaction with SQLite `BEGIN IMMEDIATE`, backward-compatible schema upgrades on persistent local SQLite databases, timezone-aware `UTCDateTime` round-trips, and React accessibility selectors.
