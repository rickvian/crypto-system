# Insignia Crypto Wallet

Full-stack take-home assignment for Insignia ("Tech Test_FS_OKTOBER 2024"):

- **Backend:** Crypto wallet REST API built with Node.js, NestJS 11, TypeScript (strict), PostgreSQL 16, and Prisma 6, implementing the 6 Insignia Stoplight endpoints plus 4 additive auth and admin endpoints.
- **Frontend:** React 19 + Vite + TypeScript admin dashboard built with Ant Design (`antd`), Axios, React Router, and MUI X Charts (`@mui/x-charts`).

> Status: all phases (Phase 1 through Phase 6) are complete. See [docs/PROGRESS.md](docs/PROGRESS.md) for phase history and PR links. The live deployment URL (plus point) is pending the Railway plan choice; the API and dashboard run locally with the steps below.

## Prerequisites

- **Node.js** 20+ and **npm**
- **Docker** and **Docker Compose** (for the local PostgreSQL 16 container), or an existing local PostgreSQL 16+ instance

## Quick Start (Backend - Port 9000)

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

### 5. Run the API

```bash
npm run start:dev
```

Once running on port `9000`:
- **Health check:** `curl -s http://localhost:9000/health`
- **Swagger UI (OpenAPI docs):** open `http://localhost:9000/api/docs` in your browser (served directly from [docs/openapi.yaml](docs/openapi.yaml)).

## Quick Start (Frontend - Port 5173)

### 1. Install dependencies and configure env

```bash
cd frontend
npm install
cp .env.example .env
```

`frontend/.env.example` sets `VITE_API_BASE_URL=http://localhost:9000`.

### 2. Run the React Admin Dashboard

```bash
npm run dev
```

Open `http://localhost:5173` and sign in with the seeded admin account (`admin` / `admin12345`).

### Frontend features
- **Login (`/login`):** Username/password authentication against `POST /auth/login` with required-field validation and inline 401 error feedback.
- **Session security:** Stores only the JWT in `localStorage`; user profile lives in `AuthContext` memory and restores on reload via `GET /auth/me`. Non-admin accounts receive a `403` screen with a Sign Out button.
- **Overview (`/`):** KPI summary cards, zero-filled daily volume line chart, transaction type breakdown doughnut chart (`GET /admin/analytics/summary`), and top users bar chart (`GET /top_users`), with 7/14/30-day window switching.
- **Transactions (`/transactions`):** Server-side paginated Ant Design table (`GET /admin/transactions`) with debounced username search, transaction type filter, UTC date range filter, column sorting, and `AbortController` cancellation for stale requests.

## Running Automated Tests

### Backend

```bash
cd backend
npm run build
npm run lint
npm test                # Jest unit tests (85 tests across 10 suites)
npm run test:integration # PostgreSQL integration tests (116 tests across 9 suites; requires Postgres)
```

### Frontend

```bash
cd frontend
npm run build
npm run lint
npm test                # Vitest + React Testing Library tests (27 tests across 4 suites)
```

## Environment Variables

### Backend (`backend/.env.example`)

| Variable | Example / Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `PORT` | `9000` | HTTP port for the NestJS API |
| `DATABASE_URL` | `postgresql://wallet:wallet@localhost:5432/wallet?schema=public` | Matches `backend/docker-compose.yml` |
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
