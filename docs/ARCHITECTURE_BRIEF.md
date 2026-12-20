# Architecture Teaching Brief - Insignia Crypto Wallet

A practical walkthrough for presenting and defending the full-stack architecture, data integrity guarantees, spec-gap decisions, and testing strategy in a technical interview.

## 1. System Overview and Request Flow

The system consists of a NestJS 11 REST API backed by PostgreSQL 16 (via Prisma 6) and a React + Vite + TypeScript admin dashboard built with Ant Design, Axios, and MUI X Charts.

```mermaid
flowchart LR
  subgraph Client["Clients"]
    FE["React Admin Dashboard (Vite, Ant Design, MUI X Charts)"]
    APIUser["Wallet API Clients / Swagger UI (/api/docs)"]
  end

  subgraph Backend["NestJS 11 API (Port 9000)"]
    Pres["Presentation Layer (Controllers, DTOs, Guards, Exception Filter)"]
    App["Application Layer (Use Cases, Ports)"]
    Dom["Domain Layer (Wallet Entity, Policies, Value Objects, Repo Interfaces)"]
    Infra["Infrastructure Layer (Prisma Repositories, Bcrypt, HS256 JWT)"]
  end

  DB[("PostgreSQL 16 (DECIMAL(24,8), CHECK Constraints, Row Locks, Indexes)")]

  FE -->|"Axios + Bearer JWT"| Pres
  APIUser -->|"HTTP JSON + JWT"| Pres
  Pres --> App
  App --> Dom
  Infra -.->|"implements"| Dom
  Infra --> DB
```

### Key request path properties
- Every incoming HTTP payload passes through the global NestJS `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`).
- Domain errors are mapped to consistent HTTP status codes (`400`, `401`, `403`, `404`, `409`, `500`) in `DomainExceptionFilter`.
- Swagger UI at `/api/docs` serves the single-source-of-truth OpenAPI 3.0.3 specification directly from `docs/openapi.yaml`.

## 2. Backend Clean Architecture and Exact Money Math

The backend enforces strict inward dependency flow:

`presentation -> application -> domain <- infrastructure`

- **Domain (`backend/src/domain/`):** Zero NestJS or Prisma imports. Contains the `Wallet` entity, exact money value object (`money.ts`), amount and credential policies, domain error classes, and repository port interfaces.
- **Application (`backend/src/application/`):** Orchestrates each business workflow (register, login, balance, topup, transfer, reports, admin queries) by calling repository ports and domain entities.
- **Infrastructure (`backend/src/infrastructure/`):** Implements domain repository interfaces with Prisma 6 and security ports with `bcrypt` and `HS256` JWT signing.
- **Presentation (`backend/src/presentation/`):** HTTP controllers, `class-validator` DTOs, `JwtAuthGuard`, `RolesGuard`, and `DomainExceptionFilter`.

### Why DECIMAL(24,8) and BigInt exact math
JavaScript IEEE-754 floating-point numbers lose precision on decimal arithmetic (for example `0.1 + 0.2 !== 0.3`) and on values above `2^53 - 1`. To keep every balance and ledger entry exact:
- PostgreSQL stores balances and transaction amounts as `DECIMAL(24,8)` (16 integer digits and 8 fractional digits, matching crypto precision).
- The domain `money.ts` module converts decimal strings and numbers into scaled `BigInt` base units (`10^8` scale) before performing addition, subtraction, or capacity checks inside `Wallet.credit()` and `Wallet.debit()`.
- One serialization helper (`toJsonNumber`) converts Prisma `Decimal` values back to JSON numbers at the API boundary.

## 3. Concurrency and Double-Spend Protection

Concurrent transfers from the same account can race if two requests read the same balance simultaneously. Deadlocks can occur if Transfer A locks User 1 then User 2 while Transfer B locks User 2 then User 1.

```mermaid
sequenceDiagram
  autonumber
  participant C1 as Transfer A (Alice -> Bob)
  participant C2 as Transfer B (Bob -> Alice)
  participant UC as TransferUseCase
  participant DB as PostgreSQL (Single TX)

  C1->>UC: POST /transfer (amount: 50)
  C2->>UC: POST /transfer (amount: 30)
  UC->>DB: BEGIN (Transfer A)
  UC->>DB: SELECT ... FROM users WHERE id IN (id1, id2) ORDER BY id ASC FOR UPDATE
  Note over DB: Transfer A acquires row locks in deterministic id ASC order
  UC->>DB: BEGIN (Transfer B)
  UC->>DB: SELECT ... FROM users WHERE id IN (id1, id2) ORDER BY id ASC FOR UPDATE
  Note over DB: Transfer B blocks cleanly without deadlock until A commits
  UC->>UC: Wallet.restore() -> sender.debit(50) & recipient.credit(50)
  UC->>DB: UPDATE users balance (-50 / +50) + INSERT transactions
  UC->>DB: COMMIT (Transfer A)
  Note over DB: Locks released; Transfer B reads fresh committed balances
  UC->>UC: Wallet.restore() -> sender.debit(30) & recipient.credit(30)
  UC->>DB: UPDATE users balance (-30 / +30) + INSERT transactions
  UC->>DB: COMMIT (Transfer B)
```

### Three layers of defense against negative balances
1. **Domain invariant:** `Wallet.debit()` rejects any debit that exceeds the current balance with `InsufficientBalanceError` (HTTP 400).
2. **Database concurrency lock:** Both sender and recipient rows are locked with `SELECT ... FOR UPDATE` ordered by `id ASC` inside one atomic database transaction.
3. **Database safety net:** PostgreSQL enforces `CHECK (balance >= 0)` on `users` and `CHECK (amount > 0)` on `transactions`.

## 4. Resolving the Three Additive Spec Gaps

The official Stoplight specification defines 6 wallet endpoints (`POST /user`, `GET /balance`, `POST /topup`, `POST /transfer`, `GET /top_transactions_per_user`, `GET /top_users`), while the frontend brief requires an admin dashboard with username/password login, paginated searchable transactions, and analytics charts. Every Stoplight contract remains intact, and 4 additive extension endpoints bridge the gaps:

| Spec Gap | Resolution |
|---|---|
| 1. Username-only registration vs password login | `POST /user` accepts an optional `password` field so Stoplight clients sending only `{ username }` still receive `201` and a token. `POST /auth/login` verifies bcrypt hashes and returns `{ token, user }`; `GET /auth/me` restores the authenticated user profile on page reload. |
| 2. Admin role and authorization | Added `role` enum (`USER`, `ADMIN`, default `USER`) on `users`. `npm run db:seed` idempotently provisions the seeded admin account. `RolesGuard` protects `/admin/*` endpoints with `403 Forbidden` for non-admin tokens, and `GET /top_users` filters to `USER` accounts so the admin account never skews leaderboards. |
| 3. Paginated searchable transactions and charts | Added `GET /admin/transactions` (pagination, case-insensitive username search, type filter, UTC date range, stable sorting) and `GET /admin/analytics/summary` (totals, zero-filled UTC daily volume, type breakdown). Overview combines `/admin/analytics/summary` with the Stoplight `GET /top_users` endpoint. |

## 5. Frontend Architecture

The React admin dashboard (`frontend/src/`) mirrors the backend's clean separation of concerns:

```mermaid
flowchart TD
  Pages["pages/ (LoginPage, OverviewPage, TransactionsPage)"]
  Comps["components/ (AppLayout, ProtectedRoute, KPI Cards, MUI X Charts, AntD Table & Filters)"]
  Hooks["hooks/ (useAdminAnalytics, useAdminTransactions with AbortController)"]
  Ctx["context/ (ServicesProvider DI Container, AuthContext)"]
  Svc["services/ (http-client Axios, auth/reports/admin APIs, TokenStorage)"]
  Types["types/ (OpenAPI TypeScript Contracts)"]

  Pages --> Comps
  Pages --> Hooks
  Pages --> Ctx
  Comps --> Types
  Hooks --> Ctx
  Hooks --> Svc
  Ctx --> Svc
  Svc --> Types
```

### Frontend design highlights
- **Dependency Injection via React Context:** `ServicesProvider` injects `tokenStorage`, `authApi`, `reportsApi`, and `adminApi`. Components and hooks read dependencies through `useServices()`, which lets Vitest + React Testing Library inject in-memory fakes with zero module-level mocking.
- **Token Security:** `LocalStorageTokenStorage` persists only the raw JWT string under one fixed key. The hydrated `AuthUser` object lives strictly in `AuthContext` memory, restored on reload via `GET /auth/me`.
- **401 Handling:** The Axios response interceptor clears the token and notifies `AuthContext` on 401 from protected endpoints, while excluding `POST /auth/login` so invalid credential errors stay visible inline on the login form.
- **Race-Condition Protection:** Every analytics and transaction request passes an `AbortController` signal. Rapid filter, search, sort, or page changes abort the in-flight request and ignore cancellation errors so stale responses never overwrite newer results.
- **UI and Chart Library Boundary:** Ant Design (`antd`) provides all layout, navigation, forms, tables, filters, alerts, and empty states. `@mui/x-charts` provides charts only (`LineChart`, `PieChart`, `BarChart`), keeping MUI styling scoped strictly to chart canvases.

## 6. Interview Q&A Talking Points

- **Why keep Stoplight endpoints untouched while adding `/admin/*` and `/auth/*`?**
  Keeping the 6 official endpoints byte-for-byte compatible guarantees automated Stoplight grading tests pass while still giving the admin dashboard proper RBAC, server-side pagination, and analytics.
- **How do you prevent race conditions in both backend and frontend?**
  On the backend, `SELECT ... FOR UPDATE` in deterministic `id ASC` order prevents double-spends and deadlocks. On the frontend, `AbortController` cancels superseded requests on query change or unmount.
- **What is your testing strategy?**
  Every test across backend and frontend carries `[happy path]`, `[unhappy path]`, or `[edge case]`. Backend runs fast domain/use-case unit tests plus real PostgreSQL integration tests covering concurrent transfers, overflow limits, RBAC, and SQL aggregations. Frontend runs Vitest + React Testing Library tests covering HTTP interceptors, auth hydration, non-admin 403 handling, chart states, and `AbortController` cancellation.
- **What would you scale next for production?**
  Move the dashboard JWT to an `HttpOnly; Secure; SameSite` cookie behind a shared domain, add cursor-based pagination for multi-million-row ledgers, introduce idempotency keys on `POST /topup` and `POST /transfer`, and add read replicas for heavy admin analytics queries.
