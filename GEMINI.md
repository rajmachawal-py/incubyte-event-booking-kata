# Project Rules: Event Ticket Booking System (Incubyte TDD Kata)

## 1. Tech Stack & Architecture
- **Backend:** Python with FastAPI, SQLAlchemy/SQLModel, and persistent PostgreSQL or SQLite (in-memory DBs are forbidden).
- **Auth:** JWT authentication with Role-Based Access Control (`user` vs. `admin`).
- **Frontend:** React (Vite) + HTML5 + CSS3 + Tailwind CSS.
- **Testing:** `pytest` (Backend) + Vitest / React Testing Library (Frontend).
- **Architecture:** Follow SOLID principles. Keep FastAPI route handlers thin; isolate business rules and custom domain exceptions inside a dedicated `services/` layer and database queries in `repositories/`.

## 2. Strict Test-Driven Development (Red-Green-Refactor)
- NEVER write implementation code before writing a failing test first.
- Follow a strict three-commit cycle for every feature and business rule:
  1. **RED:** Write failing unit/integration tests and commit (`test: add failing test for <behavior>`).
  2. **GREEN:** Write the minimal implementation to pass the tests and commit (`feat: implement <behavior>`).
  3. **REFACTOR:** Clean up duplication, improve naming, and commit (`refactor: clean up <module>`).
- Run the test suite in the terminal after every change to verify pass/fail status before moving on.

## 3. Domain Rules & Invariants (Must Enforce & Test)
- **Unique Event Code:** Reject creating or updating an event if `event_code` already exists (`409 Conflict` / `400 Bad Request`).
- **Ticket Count Validation:** Requested `tickets` must be a whole number `>= 1` and `<= seats_available`. Invalid requests must fail without altering `seats_available`.
- **Concurrency Safety:** Wrap ticket booking and cancellation in atomic database transactions with row-level locking (`with_for_update()`) so concurrent requests cannot oversell seats.
- **No Past Events:** Reject booking attempts if `event.date_time <= current_utc_time`.
- **Booking Price Snapshot:** Lock `total_price = event.ticket_price * tickets` at booking time so future event price edits do not alter past bookings.
- **Cancellation Rules:** Only the booking owner can cancel, only before `event.date_time`, and never twice. Cancelling sets `status = "cancelled"` and restores `tickets` to `seats_available`.

## 4. Mandatory Git Co-Authorship Trailer
- Every Git commit created or assisted by the AI agent MUST include two blank lines at the end of the commit message followed by:
  ```text
  Co-authored-by: Google Antigravity <antigravity-ai@users.noreply.github.com>