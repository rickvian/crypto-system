# Development Playbook - Insignia Full-Stack

How the Insignia Crypto Wallet REST API and React Admin Dashboard ("Tech Test_FS_OKTOBER 2024") are built, verified, and shipped. The design lives in [TDD.md](./TDD.md), the contract in [openapi.yaml](./openapi.yaml), and live status in [PROGRESS.md](./PROGRESS.md).

## 1. Phase-gate rule

- Execute **one phase (epic) at a time**.
- At the end of each phase, report what was built, the Git commit list, test results, and any spec decisions made, and update [PROGRESS.md](./PROGRESS.md).
- Wait for Erick's review and go-ahead before starting the next phase.

## 2. Five phases (mirroring the TDD layers)

### Phase 1 - Foundation and database
- Lock TDD.md, openapi.yaml (Redocly lint 0 errors), and diagrams/ with all spec and hardening fixes.
- Scaffold the NestJS backend in clean architecture layers (presentation, application, domain, infrastructure) plus config.
- Docker Compose for PostgreSQL 16, Prisma schema (users, transactions with DECIMAL(24,8)), and a hand-written initial migration with CHECK (balance >= 0), CHECK (amount > 0), the row-shape check, and query indexes.
- Startup env validation (DATABASE_URL, JWT_SECRET >= 32 chars, JWT_EXPIRES_IN, ADMIN_USERNAME, ADMIN_PASSWORD, BCRYPT_ROUNDS, CORS_ORIGIN), global ValidationPipe, idempotent admin seed, Swagger UI at /api/docs, GET /health.

### Phase 2 - Auth and users
- POST /user (unique username, optional bcrypt-hashed password, 201 { token }, 400, 409).
- POST /auth/login (200 { token, user }, 400, 401) and GET /auth/me (200 { id, username, role }, 401).
- @nestjs/jwt + passport-jwt: algorithms ['HS256'], Bearer first (RFC 6750) with scheme-less raw-JWT fallback, missing sub user mapped to 401, RolesGuard with @Roles('ADMIN') returning 403.
- Unit and real-Postgres integration tests for every happy and unhappy auth path.

### Phase 3 - Wallet operations
- GET /balance (200 { balance }, 401).
- POST /topup (0 < amount < 10000000, up to 8 decimals, atomic increment plus TOPUP ledger row, 204, 400, 401).
- POST /transfer (interactive Prisma transaction, SELECT ... FOR UPDATE ORDER BY id on both rows, self-transfer 400, unknown destination 404, insufficient balance 400, 204).
- Real-Postgres concurrency tests: 20 parallel double-spend transfers, opposite-direction transfers (deadlock check), direct SQL CHECK verification.

### Phase 4 - Transaction queries and admin views
- GET /top_transactions_per_user (TRANSFER rows only, debits negative, ordered by ABS(amount) DESC, limit 10).
- GET /top_users (USER-role users LEFT JOIN outbound TRANSFER rows, COALESCE(SUM(amount), 0), limit 10).
- GET /admin/transactions (pagination, username search, type and date filters, sorting, stable ordering).
- GET /admin/analytics/summary (totals, zero-filled daily volume, type breakdown).
- Unit, integration, and OpenAPI contract tests.

### Phase 5 - Frontend dashboard and release
- React + Vite + TypeScript + Ant Design + Axios + MUI X Charts (`@mui/x-charts` with `@mui/material`, `@emotion/react`, and `@emotion/styled` peer dependencies; only chart components are imported).
- /login, AuthContext (only the JWT in localStorage, user in memory, GET /auth/me on reload), protected routes, forbidden screen with Sign Out, Axios Bearer and 401 interceptors.
- Overview (KPI cards and charts from GET /admin/analytics/summary plus GET /top_users) and Transactions (server-side pagination, debounced search, filters, sorting, AbortController).
- Frontend tests, final visual pass, README, architecture teaching brief, live deployment.

### Phase 6 - Simplification
- Simplify the schema usage, backend, frontend, and test suite while keeping every backend and frontend requirement and plus point.
- Keep the Prisma schema and initial migration unchanged; simplify the admin seed; consolidate small backend files (domain errors, DTO helpers); remove redundant wrappers and dead code.
- Keep pure-logic backend unit tests and all real-PostgreSQL integration suites; prune mock-heavy unit suites that duplicate them; consolidate frontend tests into four focused suites.

## 3. Backend verification (three layers)

1. **Unit tests (Jest):** pure, collaborator-free logic only: money math, Wallet invariants, amount, date range, analytics, and credential policies, JWT extraction, env validation, domain error mapping, and the OpenAPI document. Use cases, DTOs, guards, and wiring are verified by the integration tests.
2. **Integration tests (throwaway PostgreSQL):** apply Prisma migrations to a disposable test database and exercise every endpoint over HTTP (happy and unhappy paths), status codes and shapes against openapi.yaml, concurrency, and DB CHECK constraints.
3. **Deployed smoke harness (curl or script):** call the live API URL end to end and assert exact status codes and JSON shapes for the six Stoplight endpoints and the extensions.

## 4. Frontend verification

1. **Component tests (Vitest + React Testing Library + in-memory fake services injected through ServicesProvider):** login validation and 401 handling, route guards, Sign Out, pagination/search/filter query parameters, stale-request aborts, Axios 401 redirect, chart rendering and empty states.
2. **Manual browser walkthrough:** login, transaction search/filter/pagination/sorting, and chart rendering checked by hand against the local API (and the deployed URL once it exists).
3. **Final visual pass:** desktop and mobile layouts, loading/empty/error states, table and chart polish.

## 5. Definition of done per phase
- All tests for the phase pass locally; build has 0 TypeScript errors; lint passes.
- Docs (TDD, openapi.yaml, diagrams) match the code; plain hyphens only.
- Small focused commits (see [STANDARDS.md](./STANDARDS.md) section 5); PROGRESS.md updated.
