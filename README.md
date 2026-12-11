# EventPulse — Event Ticket Booking System (Incubyte TDD Kata)

A full-stack **Event Ticket Booking System** built with **FastAPI**, **SQLAlchemy**, **persistent SQLite**, **JWT Role-Based Access Control (`user` / `admin`)**, and a **React + Vite + Tailwind CSS** single-page application using strict **Red-Green-Refactor TDD**.

---

## Key Features Implemented

### Backend API (FastAPI + SQLAlchemy + Persistent SQLite)
- **JWT Authentication & RBAC:**
  - `POST /api/auth/register` — Registers `user` (default) or `admin` accounts with bcrypt password hashing and duplicate-email protection (`409 Conflict`).
  - `POST /api/auth/login` — Issues signed JWT bearer tokens alongside user profile and role.
  - `get_current_user` & `require_admin` dependencies in `backend/app/api/deps.py`.
- **Events Management & Search (`backend/app/api/events.py`):**
  - `POST /api/events` (Admin only) — Enforces unique `event_code` (`409 Conflict`).
  - `GET /api/events` — Returns upcoming events (`date_time > UTC now`) ordered chronologically.
  - `GET /api/events/search` — Multi-parameter filtering by `name`, `venue`, `category`, `start_date`, `end_date`, `min_price`, and `max_price`.
  - `PUT /api/events/{event_id}` (Admin only) — Updates event fields while preserving `event_code` uniqueness.
  - `DELETE /api/events/{event_id}` (Admin only) — Deletes an event.
- **Bookings, Seat Top-Up & Concurrency Safety (`backend/app/api/bookings.py`):**
  - `POST /api/events/{event_id}/book` — Validates positive whole-number ticket counts, blocks past events, checks available seats, locks `total_price = ticket_price * tickets` at booking time, and executes inside an atomic transaction (`with_for_update()` + SQLite `BEGIN IMMEDIATE` / WAL) to prevent overselling under concurrent requests.
  - `POST /api/events/{event_id}/add-seats` (Admin only) — Atomically adds seats to an event.
  - `GET /api/bookings/me` — Lists the authenticated user's bookings with nested event details, newest first.
  - `POST /api/bookings/{booking_id}/cancel` — Owner-only cancellation prior to `event.date_time`, preventing double cancellation and restoring seats atomically.
- **Idempotent Demo Seed (`backend/app/seed.py`):**
  - Seeds Demo Admin, Demo User, and 6 sample events across `concert`, `conference`, `sports`, and `theatre` (including upcoming events, a 2-seat low-availability event, a 0-seat sold-out event, and a past event).

### Frontend SPA (React + Vite + Tailwind CSS)
- **Auth & Navigation:** `Navbar`, `LoginPage` (with **Fill Demo User** / **Fill Demo Admin** helpers), `RegisterPage`, `AuthContext`, and `apiRequest` client (`Authorization: Bearer` + `401` auto-logout).
- **Events Discovery:** `EventsDashboard`, `EventFilters` (multi-parameter search + reset), and `EventCard` (low-seat badge when `1–5` seats remain, disabled `Sold Out` / `Event Started` states).
- *(In Progress — Phase 5)*: Interactive booking modal, My Bookings cancellation view, and Admin management dashboard.

---

## Project Structure

```text
Incubyte_assessment/
├── backend/
│   ├── app/
│   │   ├── api/            # Thin FastAPI routers & auth/DI dependencies
│   │   ├── models/         # SQLAlchemy ORM models (User, Event, Booking)
│   │   ├── repositories/   # Database query & locking layer
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── services/       # Business rules & domain logic
│   │   ├── config.py       # Settings (DATABASE_URL, JWT, CORS)
│   │   ├── database.py     # Persistent SQLite engine & atomic transactions
│   │   ├── exceptions.py   # Domain exception hierarchy
│   │   ├── main.py         # FastAPI app, CORS, and error handlers
│   │   └── seed.py         # Idempotent demo user & event seeding
│   ├── tests/              # pytest unit, integration, and concurrency tests
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/            # Fetch API client
│   │   ├── components/     # Navbar, EventCard, EventFilters, AuthLayout, FormAlert
│   │   ├── context/        # AuthContext
│   │   ├── pages/          # LoginPage, RegisterPage, EventsDashboard
│   │   ├── utils/          # Shared currency/date formatters
│   │   └── __tests__/      # Vitest + React Testing Library suites
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
├── prompts/                # Unedited AI session exports
├── screenshots/            # Application screenshots
└── GEMINI.md               # TDD, architecture, and commit guidelines
```

---

## Local Setup & Run Instructions

### Prerequisites
- **Python 3.12+**
- **Node.js 20+** and **npm**

### 1. Backend Setup, Seeding & Server

From the repository root (PowerShell on Windows):

```powershell
# Create & activate virtual environment (if not already created)
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install backend dependencies
pip install -r backend\requirements.txt

# Optional: copy .env.example if customizing DATABASE_URL or SECRET_KEY
# Copy-Item backend\.env.example backend\.env

# Initialize database and seed demo users & events
Set-Location backend
..\.venv\Scripts\python.exe -m app.seed

# Start FastAPI server on http://localhost:8000
..\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive Swagger docs are available at `http://localhost:8000/docs`.

### 2. Frontend Setup & Dev Server

In a second terminal from the repository root:

```powershell
Set-Location frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Demo Accounts (from `backend/app/seed.py`)

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@incubyte.co` | `Admin@123` |
| **User** | `user@incubyte.co` | `User@123` |

---

## Running Tests

### Backend (`pytest`)
```powershell
Set-Location backend
..\.venv\Scripts\pytest.exe -v --cov=app --cov-report=term-missing
```
- **Latest Verified Result:** **61 passed** (`test_auth.py`, `test_events.py`, `test_bookings.py`, `test_concurrency.py`) with **97% coverage** across `backend/app`.

### Frontend (`Vitest` + React Testing Library)
```powershell
Set-Location frontend
npm test
npm run build
```
- **Latest Verified Result:** **12 passed** (`AuthFlow.test.jsx`, `EventCard.test.jsx`) and clean `vite build` output.

---

## My AI Usage

- **AI Tool Used:** Google Antigravity
- **How It Was Used:**
  - Enforced strict **Red-Green-Refactor** TDD cycles (`test:` -> `feat:` -> `refactor:`) across backend authentication, event CRUD/search, transactional ticket booking/cancellation, multi-threaded concurrency tests, and React/Vitest frontend components.
  - Designed the layered FastAPI architecture (`api/` -> `services/` -> `repositories/` -> `models/`) with custom domain exceptions, SQLite `UTCDateTime` handling, and `with_for_update()` + `BEGIN IMMEDIATE` write-lock concurrency safety.
  - Scaffolded the Vite + Tailwind CSS + Vitest frontend with accessible form controls, demo credential helpers, and event filtering/status states.
- **Reflection:** Driving each capability from failing tests first caught subtle edge cases early (such as SQLite naive datetime round-trips, `get_current_user` starting an implicit read transaction before `BEGIN IMMEDIATE`, and self-`event_code` collision checks during updates), keeping the codebase modular and refactor-friendly.
