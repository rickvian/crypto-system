# Insignia Crypto Wallet

Full-stack take-home assignment for Insignia ("Tech Test_FS_OKTOBER 2024"):

- **Backend:** Crypto wallet REST API built with Node.js, NestJS 11, TypeScript (strict), PostgreSQL 16, and Prisma 6, implementing the 6 Insignia Stoplight endpoints plus 4 additive auth and admin endpoints.
- **Frontend:** React 19 + Vite + TypeScript admin dashboard built with Ant Design (`antd`), Axios, React Router, and MUI X Charts (`@mui/x-charts`).

> Status: all phases (Phase 1 through Phase 6) are complete. See [docs/PROGRESS.md](docs/PROGRESS.md) for phase history and PR links. For submission gaps and reviewer caveats, see [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md). Deploy steps (including Railway **Free** tier) are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Live demo (fill in after deploy)

| | URL |
|---|---|
| API | _TBD - e.g. `https://your-api.up.railway.app`_ |
| Swagger | _API URL_`/api/docs` |
| Admin dashboard | _TBD - e.g. Vercel or Railway Website_ |
| Login | `admin` / password from `ADMIN_PASSWORD` used at seed time |

After deploy, run `./scripts/smoke.sh` with `API_BASE_URL` set (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

## API behavior notes (reviewers)

- The **six Insignia Stoplight endpoints** are implemented as documented in [docs/openapi.yaml](docs/openapi.yaml). **Additive** dashboard APIs (`/auth/*`, `/admin/*`) are marked `[Extension]` in that file; they do not change Stoplight paths or status codes for valid payloads.
- **Unknown JSON fields** on request bodies return **400** on all endpoints (global validation). Integration tests assert this for registration, topup, transfer, and login.
- **`GET /top_transactions_per_user`** returns **TRANSFER** ledger rows only (credits and debits between users). **Topups are excluded**; a user with only topups gets `200` and `[]`. See [docs/TDD.md](docs/TDD.md) FR-6 and `backend/test/reports.int.spec.ts`.
- **Charts:** the dashboard uses **MUI X Charts** (`@mui/x-charts`). The frontend brief allows any charting library (e.g. Chart.js or D3.js).

## Prerequisites

- **Node.js** 20+ and **npm**
- **Docker** and **Docker Compose** (used by `backend/docker-compose.yml` to run the local PostgreSQL 16 database), or an existing local PostgreSQL 16+ instance

## Quick Start (Backend - Port 9000)

Note: `backend/docker-compose.yml` defines the PostgreSQL `db` service only. Run every backend command below from inside the `backend/` directory.

### 1. Install dependencies

```bash
cd backend
npm install
```

`npm install` automatically runs `prisma generate` via the `postinstall` script.

### 2. Configure environment variables

Plain-text local defaults are provided in `.env.example` (at both the repository root and `backend/.env.example`) for easy local copying.

```bash
cp .env.example .env
```

`.env` is gitignored and never committed.

### 3. Start PostgreSQL

```bash
docker compose up -d db
```

Wait until the container healthcheck reports healthy (PostgreSQL listens on `localhost:5432` with user `wallet`, password `wallet`, database `wallet`). If you prefer your own local PostgreSQL instance, update `DATABASE_URL` in `backend/.env`.

### 4. Apply migrations and seed the admin account

```bash
npm run db:migrate
npm run db:seed
```

- `npm run db:migrate` applies Prisma migrations (creating `users` and `transactions` tables, non-negative balance `CHECK` constraints, positive amount `CHECK` constraints, and indexes).
- `npm run db:seed` idempotently creates the seeded admin account from `ADMIN_USERNAME` and `ADMIN_PASSWORD` (default `admin` / `admin12345`).

### 5. Build and run the API

**Development (watch mode):**

```bash
npm run start:dev
```

**Production build and start:**

```bash
npm run build
npm run start:prod
```

Once running on port `9000`:
- **Health check:** `curl -s http://localhost:9000/health`
- **Swagger UI (OpenAPI docs):** open `http://localhost:9000/api/docs` in your browser (served directly from [docs/openapi.yaml](docs/openapi.yaml)).
- **Logging:** HTTP and Nest logs use [Pino](https://getpino.io/) via `nestjs-pino`. In `NODE_ENV=development`, output is colorized through `pino-pretty`; production uses JSON logs at `info` level. `Authorization` headers are redacted.

## Quick Start (Frontend - Port 5173)

### 1. Install dependencies and configure env

```bash
cd frontend
npm install
cp .env.example .env
```

`frontend/.env.example` sets `VITE_API_BASE_URL=http://localhost:9000`.

### 2. Build and run the React Admin Dashboard

**Development:**

```bash
npm run dev
```

**Production build and preview:**

```bash
npm run build
npm run preview
```

Open `http://localhost:5173` (or the preview URL printed by Vite) and sign in with the seeded admin account (`admin` / `admin12345`).

### Frontend features
- **Login (`/login`):** Username/password authentication against `POST /auth/login` with required-field validation and inline 401 error feedback.
- **Session security:** Stores only the JWT in `localStorage`; user profile lives in `AuthContext` memory and restores on reload via `GET /auth/me`. Non-admin accounts receive a `403` screen with a Sign Out button.
- **Overview (`/`):** KPI summary cards, zero-filled daily volume line chart, transaction type breakdown doughnut chart (`GET /admin/analytics/summary`), and top users bar chart (`GET /top_users`), with 7/14/30-day window switching.
- **Transactions (`/transactions`):** Server-side paginated Ant Design table (`GET /admin/transactions`) with debounced username search, transaction type filter, UTC date range filter, column sorting, and `AbortController` cancellation for stale requests.

## API Endpoints and Quick Walkthrough

### Endpoint summary

**Stoplight spec endpoints (6):**
- `POST /user` - Register a user by `username` (optional `password`), returns `201 { token }`
- `GET /balance` - Read caller's wallet balance (`Authorization` token), returns `200 { balance }`
- `POST /topup` - Deposit funds (`0 < amount < 10000000`), returns `204`
- `POST /transfer` - Transfer funds to `to_username` (balance stays `>= 0`), returns `204`
- `GET /top_transactions_per_user` - Top 10 transfers for caller by absolute value (debits negative), returns `200`
- `GET /top_users` - Top 10 `USER`-role accounts by total outbound transfer value, returns `200`

**Additive extensions and health (5):**
- `POST /auth/login` - Username/password login for dashboard or users with a password, returns `200 { token, user }`
- `GET /auth/me` - Restore authenticated user session (`id`, `username`, `role`), returns `200`
- `GET /admin/transactions` - Paginated, searchable, filterable, sortable ledger (`ADMIN` role required), returns `200`
- `GET /admin/analytics/summary` - KPI totals, zero-filled UTC daily volume, and type breakdown (`ADMIN` role required), returns `200`
- `GET /health` - Service health probe, returns `200 { status: "ok", database: "up" }`

### Sample `curl` walkthrough (populate demo data)

Run these commands after starting the backend so the admin dashboard has sample transactions to display:

```bash
# 1. Register two users and capture Alice's token
ALICE_TOKEN=$(curl -s -X POST http://localhost:9000/user \
  -H "Content-Type: application/json" \
  -d '{"username":"alice"}' | node -e "console.log(JSON.parse(require('fs').readFileSync(0,'utf8')).token)")

curl -s -X POST http://localhost:9000/user \
  -H "Content-Type: application/json" \
  -d '{"username":"bob"}'

# 2. Top up Alice's wallet by 500
curl -i -X POST http://localhost:9000/topup \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount":500}'

# 3. Transfer 125.5 from Alice to Bob
curl -i -X POST http://localhost:9000/transfer \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"to_username":"bob","amount":125.5}'

# 4. Read Alice's balance, top transactions, and overall top users
curl -s http://localhost:9000/balance -H "Authorization: Bearer $ALICE_TOKEN"
curl -s http://localhost:9000/top_transactions_per_user -H "Authorization: Bearer $ALICE_TOKEN"
curl -s http://localhost:9000/top_users -H "Authorization: Bearer $ALICE_TOKEN"
```

## Running Automated Tests

### Backend

```bash
cd backend
npm run build
npm run lint
npm test                 # Jest unit tests (85 tests across 10 suites)
npm run test:integration # PostgreSQL integration tests (116 tests across 9 suites; requires Postgres)
```

For `npm run test:integration`, the test harness creates and drops isolated temporary databases using `TEST_DATABASE_ADMIN_URL` (defaults to `postgresql://wallet:wallet@localhost:5432/postgres`, matching `backend/docker-compose.yml`). If you use a custom PostgreSQL instance, set `TEST_DATABASE_ADMIN_URL` to a connection string whose role is allowed to run `CREATE DATABASE`.

### Frontend

```bash
cd frontend
npm run build
npm run lint
npm test                 # Vitest + React Testing Library tests (27 tests across 4 suites)
```

### Bruno API collection (manual / automated checks)

Open `bruno/insignia-wallet-api` in [Bruno](https://www.usebruno.com/). Use the **local** environment, then run folder **07-walkthrough** (full Stoplight + admin flow) or the whole collection. See [bruno/insignia-wallet-api/README.md](bruno/insignia-wallet-api/README.md).

### Smoke test (API running)

```bash
export API_BASE_URL=http://localhost:9000
export ADMIN_USERNAME=admin
export ADMIN_PASSWORD=admin12345
./scripts/smoke.sh
```

## Dependencies and security

`npm ci` in `backend/` and `frontend/` installs exact versions from each `package-lock.json`. Advisories may appear in `npm audit` output; upgrade dependencies after submission unless a fix is required for the demo.

## Environment Variables

### Backend (`backend/.env.example`)

| Variable | Example / Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `PORT` | `9000` | HTTP port for the NestJS API |
| `DATABASE_URL` | `postgresql://wallet:wallet@localhost:5432/wallet?schema=public` | Matches `backend/docker-compose.yml` |
| `TEST_DATABASE_ADMIN_URL` | `postgresql://wallet:wallet@localhost:5432/postgres` | Optional; used by `npm run test:integration` to create/drop temp test databases |
| `JWT_SECRET` | `insignia-practice-local-jwt-secret-key-2026-dev-only` | Required; minimum 32 characters (HS256) |
| `JWT_EXPIRES_IN` | `24h` | JWT lifetime |
| `ADMIN_USERNAME` | `admin` | Username for the seeded admin account |
| `ADMIN_PASSWORD` | `admin12345` | Password for the seeded admin account |
| `BCRYPT_ROUNDS` | `10` | bcrypt cost factor (10 for local/test, 12 for production) |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated allowed origins for the frontend |

### Frontend (`frontend/.env.example`)

| Variable | Example / Default | Notes |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:9000` | Base URL for the NestJS API |

## Project Structure

```text
.
├── .env.example                 # Root plain-text environment template
├── AGENTS.md                    # Context for incoming engineers and AI agents
├── README.md                    # Project setup and overview
├── bruno/
│   └── insignia-wallet-api/     # Bruno requests + tests for all API endpoints
├── backend/
│   ├── .env.example             # Backend environment template
│   ├── docker-compose.yml       # Local PostgreSQL 16 service
│   ├── prisma/                  # Schema, SQL migrations (CHECK constraints & indexes), admin seed
│   └── src/
│       ├── config/              # Startup env validation and typed config
│       ├── domain/              # Wallet entity invariants, value objects, policies, repo ports, errors
│       ├── application/         # Use cases and application ports
│       ├── infrastructure/      # Prisma adapters and security services
│       └── presentation/        # Controllers, DTOs, guards, filters, Swagger
├── frontend/
│   ├── .env.example             # Frontend environment template
│   └── src/
│       ├── types/               # OpenAPI TypeScript contracts
│       ├── services/            # TokenStorage, Axios HTTP client, auth/admin APIs
│       ├── context/             # ServicesProvider (DI) and AuthContext
│       ├── hooks/               # useAdminAnalytics and useAdminTransactions (AbortController)
│       ├── components/          # AppLayout, ProtectedRoute, KPI cards, MUI X Charts, table & filters
│       └── pages/               # LoginPage, OverviewPage, TransactionsPage
└── docs/
    ├── ARCHITECTURE_BRIEF.md    # Interview architecture teaching brief with Mermaid diagrams
    ├── TDD.md                   # Technical Design Document
    ├── openapi.yaml             # OpenAPI 3.0.3 contract
    ├── diagrams/                # Mermaid architecture diagrams
    ├── guidelines/              # Backend, frontend, React, testing, git, and architecture guidelines
    ├── DEVELOPMENT_PLAYBOOK.md  # Phase breakdown and verification plan
    ├── DEPLOYMENT.md            # Railway/Vercel deploy and smoke verification
    ├── SUBMISSION_CHECKLIST.md  # Assignment coverage, caveats, submission template
    ├── STANDARDS.md             # Coding, architecture, and commit standards
    └── PROGRESS.md              # Living phase status tracker
```

## Deliverables and Documentation

| Deliverable / Document | Location |
|---|---|
| 1. Setup and Usage Guide | [README.md](README.md) |
| 2. Technical Design Document (TDD) | [docs/TDD.md](docs/TDD.md) |
| 3. OpenAPI 3.0.3 Contract + Swagger UI | [docs/openapi.yaml](docs/openapi.yaml) and `http://localhost:9000/api/docs` |
| 4. Full-Stack Codebase | `backend/` and `frontend/` |
| 5. Automated Unit and Integration Tests | `backend/src/**/*.spec.ts`, `backend/test/**/*.int.spec.ts`, `frontend/src/**/*.test.ts(x)` |
| 6. Architecture Teaching Brief + Diagrams | [docs/ARCHITECTURE_BRIEF.md](docs/ARCHITECTURE_BRIEF.md) and [docs/diagrams/index.mdx](docs/diagrams/index.mdx) |
| Engineering Guidelines | [docs/guidelines/backend.md](docs/guidelines/backend.md), [docs/guidelines/frontend-react.md](docs/guidelines/frontend-react.md), [docs/guidelines/testing.md](docs/guidelines/testing.md) |
| Progress Tracker | [docs/PROGRESS.md](docs/PROGRESS.md) |
| Submission checklist and gap fixes | [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md) |
| Deployment guide | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
