# Implementation Plan — Event Ticket Booking System (TDD Kata)

> Living roadmap aligned with [GEMINI.md](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/GEMINI.md) and the assessment specification. Updated as each phase completes.

## Progress Overview

| Phase | Scope | Status | Verification / Notes |
| --- | --- | --- | --- |
| **Phase 1** | Backend Setup, Persistent DB & JWT Auth | `[x]` **Completed** | 22/22 `pytest` passing (98% coverage), 9 TDD commits (`880b1c2`..`bd839eb`) |
| **Phase 2** | Events CRUD, Search/Filter & Admin RBAC | `[ ]` Pending | Next up |
| **Phase 3** | Bookings, Cancellation, Concurrency & Seed | `[ ]` Pending | Includes `with_for_update()` concurrency tests |
| **Phase 4** | Frontend Setup, Auth UI & Events Dashboard | `[ ]` Pending | React + Vite + Tailwind + Vitest/RTL |
| **Phase 5** | Frontend Booking, My Bookings & Admin UI | `[ ]` Pending | Includes end-to-end UI verification |
| **Phase 6** | README, Screenshots, Test Report & Packaging | `[ ]` Pending | `prompts/`, `README.md`, Git bundle/repo check |

---

## Phase 1: Backend Setup, Database & JWT Authentication `[x]`

- **Deliverables Completed:**
  - [requirements.txt](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/requirements.txt), [.env.example](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/.env.example)
  - [config.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/config.py) (`DATABASE_URL` defaulting to `sqlite:///./event_booking.db`, in-memory DB guard, JWT settings)
  - [database.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/database.py) (`Base`, `create_db_engine`, SQLite FK pragma, `SessionLocal`, `init_db`, `get_db`)
  - [user.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/models/user.py) (`User` model, `UserRole` enum `"user"` | `"admin"`)
  - [exceptions.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/exceptions.py), [auth.py (schemas)](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/schemas/auth.py), [user_repo.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/repositories/user_repo.py), [auth_service.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/services/auth_service.py)
  - [auth.py (router)](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/api/auth.py) (`POST /api/auth/register`, `POST /api/auth/login`), [deps.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/api/deps.py) (`get_current_user`, `require_admin`), [main.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/main.py)
  - [conftest.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/tests/conftest.py) & [test_auth.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/tests/test_auth.py) (isolated file-based SQLite fixtures, 22 tests passing)

---

## Phase 2: Events CRUD, Search/Filter & Admin Authorization `[ ]`

- **Goal:** Implement event management and discovery endpoints following strict Red-Green-Refactor (`test:` -> `feat:` -> `refactor:`).
- **Target Files:**
  - [event.py (model)](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/models/event.py): `Event` (`id`, unique `event_code`, `name`, `venue`, `category`, `date_time` UTC, `ticket_price`, `seats_available`)
  - [event.py (schema)](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/schemas/event.py): create, update, response, and search query schemas
  - [event_repo.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/repositories/event_repo.py): CRUD + dynamic search/filter queries
  - [event_service.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/services/event_service.py): business rules & domain exceptions (`DuplicateEventCodeError` -> `409 Conflict`, `EventNotFoundError` -> `404`)
  - [events.py (router)](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/api/events.py) & [main.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/main.py):
    - `POST /api/events` (Admin only via `require_admin`)
    - `GET /api/events` (Authenticated via `get_current_user`; upcoming events)
    - `GET /api/events/search` (Authenticated; filter by `name`, `venue`, `category`, date range, price range)
    - `PUT /api/events/{id}` (Admin only; enforces unique `event_code`)
    - `DELETE /api/events/{id}` (Admin only)
  - [test_events.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/tests/test_events.py)
- **Done Criteria:** All event endpoint, RBAC (`401`/`403`), unique `event_code` (`409`), and search/filter tests pass with TDD commit trail.

---

## Phase 3: Ticket Booking, Cancellation, Concurrency & Seed `[ ]`

- **Goal:** Implement atomic booking, seat top-up, cancellation rules, concurrency protection, and seeding via strict Red-Green-Refactor.
- **Target Files:**
  - [booking.py (model)](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/models/booking.py): `Booking` (`id`, `user_id` FK, `event_id` FK, `tickets`, `total_price` snapshot, `booked_at`, `status` enum `"confirmed"` | `"cancelled"`)
  - [booking.py (schema)](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/schemas/booking.py)
  - [booking_repo.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/repositories/booking_repo.py) & [event_repo.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/repositories/event_repo.py) (transactional row locking with `with_for_update()` + SQLite `BEGIN IMMEDIATE` compatibility)
  - [booking_service.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/services/booking_service.py):
    - Whole-number ticket count (`>= 1` and `<= seats_available`), unchanged seats on failure
    - Reject past events (`event.date_time <= current_utc_time`)
    - Lock `total_price = event.ticket_price * tickets` at booking time
    - Owner-only cancellation before `event.date_time`, prevent double cancellation, restore `seats_available`
  - [bookings.py (router)](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/api/bookings.py) & [events.py (router)](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/api/events.py):
    - `POST /api/events/{id}/book`
    - `POST /api/events/{id}/add-seats` (Admin only)
    - `GET /api/bookings/me`
    - `POST /api/bookings/{id}/cancel`
  - [seed.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/seed.py) & CORS middleware in [main.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/app/main.py)
  - [test_bookings.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/tests/test_bookings.py) & [test_concurrency.py](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/backend/tests/test_concurrency.py)
- **Done Criteria:** All business rules, price-snapshot isolation, and multi-threaded concurrency tests pass with zero overselling.

---

## Phase 4: Frontend Setup, Auth Flow & Events Discovery UI `[ ]`

- **Goal:** Scaffold the React + Vite + Tailwind CSS SPA and implement authentication + upcoming events discovery with Vitest/RTL TDD cycles.
- **Target Files:**
  - [package.json](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/package.json), [vite.config.js](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/vite.config.js), [tailwind.config.js](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/tailwind.config.js), [index.html](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/index.html), [index.css](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/index.css)
  - [client.js](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/api/client.js) & [AuthContext.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/context/AuthContext.jsx)
  - [Navbar.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/components/Navbar.jsx), [LoginPage.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/pages/LoginPage.jsx), [RegisterPage.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/pages/RegisterPage.jsx)
  - [EventsDashboard.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/pages/EventsDashboard.jsx), [EventCard.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/components/EventCard.jsx), [EventFilters.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/components/EventFilters.jsx), [App.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/App.jsx), [main.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/main.jsx)
  - [EventCard.test.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/__tests__/EventCard.test.jsx) and auth/filter component tests
- **Done Criteria:** Users can register, log in, browse upcoming events, and search/filter by name, venue, category, date range, and price range; all Vitest tests pass.

---

## Phase 5: Frontend Booking Flow, My Bookings & Admin UI `[ ]`

- **Goal:** Build interactive booking, cancellation, and admin management workflows, followed by live browser verification.
- **Target Files:**
  - [BookingModal.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/components/BookingModal.jsx) (ticket quantity selector, disabled state when sold out or past start time)
  - [MyBookingsPage.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/pages/MyBookingsPage.jsx) (bookings list, price snapshot, status, conditional Cancel action)
  - [AdminDashboard.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/pages/AdminDashboard.jsx) & [AdminEventModal.jsx](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/frontend/src/components/AdminEventModal.jsx) (add/edit/delete events, add seats)
  - Component/integration tests in `frontend/src/__tests__/`
- **Done Criteria:** All frontend unit/integration tests pass and live full-stack browser flows (register, login, search, book, cancel, admin CRUD) are verified and captured in `screenshots/`.

---

## Phase 6: Documentation, Test Report & Submission Packaging `[ ]`

- **Goal:** Finalize all Incubyte assessment deliverables and verify clean repository / bundle packaging.
- **Target Files:**
  - [README.md](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/README.md) (project overview, local setup & run instructions, embedded screenshots, mandatory `"My AI Usage"` section, test report results)
  - [docker-compose.yml](file:///c:/Users/Lakshay/Desktop/Projects/Incubyte_assessment/docker-compose.yml) (optional container setup verification)
  - `prompts/` (full unedited AI conversation exports)
  - Final verification: `pytest --cov=app` + `npm test`, `git log` review for Red-Green-Refactor & `Co-authored-by` trailers, and optional `git bundle` verification.
