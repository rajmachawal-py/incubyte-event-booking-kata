---
name: tdd-cycle
description: Enforces strict Red-Green-Refactor TDD commits for every backend endpoint, business rule, and frontend component in the Event Ticket Booking System.
---

# TDD Cycle Execution Steps
1. **Spec Check:** Confirm the exact acceptance criteria and edge cases before touching code.
2. **Red Phase:** Write a failing test in `backend/tests/` or `frontend/src/__tests__/`. Run `pytest` or `npm test` via terminal to verify it fails for the expected reason. Commit with `test: ...` and the `Co-authored-by` trailer.
3. **Green Phase:** Write the simplest code needed to make the test pass. Re-run tests to confirm green. Commit with `feat: ...` and the `Co-authored-by` trailer.
4. **Refactor Phase:** Apply SOLID principles, remove duplication, and verify all tests still pass. Commit with `refactor: ...` and the `Co-authored-by` trailer.