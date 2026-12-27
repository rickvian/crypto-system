# Testing Review Guidelines

Consult this checklist after every commit that adds or changes tests before moving on.

## 1. Mandatory Test Naming Convention
Every test case description must include one of these bracketed labels so coverage intent is immediately scannable in test output:
- `[happy path]` - normal expected behavior with valid inputs.
- `[unhappy path]` - invalid inputs, auth failures, missing resources, or rejected operations.
- `[edge case]` - boundary values, concurrency races, empty datasets, idempotency, or extreme inputs.

Examples:
- `"POST /user registers a new user and returns 201 [happy path]"`
- `"POST /transfer succeeds and returns 204 [happy path]"`
- `"POST /transfer rejects negative amount with 400 [unhappy path]"`
- `"POST /transfer concurrent transfers never drive balance below zero [edge case]"`
- `"TransactionsTable filters by search query and resets to page 1 [happy path]"`
- `"TransactionsTable renders empty state when API returns 0 rows [edge case]"`

## 2. Testing Philosophy - Fewer, Broader Tests
- **Prefer broader integration-style tests over many narrow unit tests:** favor tests that exercise a full vertical slice of the system (for example, controller -> use case -> repository with realistic mock data or a throwaway PostgreSQL test database) rather than isolated single-function unit tests that mirror implementation details.
- **Reserve unit tests for pure logic:** write isolated unit tests only for pure, collaborator-free logic (such as parsers, validators, formatting helpers, or domain calculations).
- **Avoid brittle over-mocking:** assert observable outcomes (HTTP status codes, response payloads, database state, rendered UI) rather than internal method call counts wherever possible.

## 3. Coverage Requirements (Backend and Frontend)
- **Backend:** every endpoint must have at least one `[happy path]`, one `[unhappy path]`, and relevant `[edge case]` tests (including boundary values, auth/role enforcement, and concurrency safety for transfers).
- **Frontend:** every page and critical user flow (login, route guards, transactions search/filter/pagination, charts, error/empty states) must have `[happy path]`, `[unhappy path]`, and `[edge case]` tests.

## 4. Commit Checklist for Tests
- [ ] Every added or modified `it(...)` / `test(...)` description includes `[happy path]`, `[unhappy path]`, or `[edge case]`.
- [ ] Tests exercise meaningful vertical slices (controller -> service/use case -> repository, or rendered component flows) with realistic test data rather than trivial isolated mocks.
- [ ] Pure collaborator-free helpers have focused unit tests where appropriate.
- [ ] Every endpoint or feature touched has at least one `[happy path]`, one `[unhappy path]`, and applicable `[edge case]` test.
- [ ] Full test suite, build, and lint pass cleanly before moving on.
