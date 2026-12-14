# Insignia Crypto Wallet

Full-stack take-home assignment for Insignia ("Tech Test_FS_OKTOBER 2024"):

- **Backend:** Crypto wallet REST API built with Node.js, NestJS 11, TypeScript (strict), PostgreSQL 16, and Prisma 6, implementing the Insignia Stoplight specification plus additive admin dashboard endpoints.
- **Frontend:** React admin dashboard with Ant Design, Axios, and MUI X Charts (`@mui/x-charts`, planned for Phase 5).

> Status: delivered phase by phase across separate pull requests. See [docs/PROGRESS.md](docs/PROGRESS.md) for current phase status.

## Prerequisites

- **Node.js** 20+ and **npm**
- **Docker** and **Docker Compose** (for the local PostgreSQL 16 container), or an existing local PostgreSQL 16+ instance

## Quick Start (Backend)

### 1. Install dependencies

```bash
cd backend
npm install
```

`npm install` automatically runs `prisma generate` via the `postinstall` script.

### 2. Configure environment variables

This is a practice take-home project, so plain-text local defaults are provided in `.env.example` (at both the repository root and `backend/.env.example`) for easy local copying.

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

Development mode (with file watching):

```bash
npm run start:dev
```

Production build and run:

```bash
npm run build
npm run start:prod
```

## Verify the Running API

Once the server is running on port `9000` (default):

- **Health check:**
  ```bash
  curl -s http://localhost:9000/health
  ```
  Returns `200 OK` with database connectivity status.
- **Swagger UI (OpenAPI docs):**
  Open `http://localhost:9000/api/docs` in your browser to inspect the full API contract served directly from [docs/openapi.yaml](docs/openapi.yaml).

## Environment Variables

All variables are validated at startup (see `backend/src/config/env.validation.ts`).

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

## Available Backend Scripts

Run these inside `backend/`:

| Script | Description |
|---|---|
| `npm run start:dev` | Start NestJS in watch mode |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start:prod` | Run compiled `dist/main.js` |
| `npm run lint` | Run ESLint across `src/`, `test/`, and `prisma/` |
| `npm run format` | Format TypeScript files with Prettier |
| `npm test` | Run Jest unit tests |
| `npm run test:watch` | Run Jest in watch mode |
| `npm run test:cov` | Run Jest with coverage report |
| `npm run prisma:generate` | Regenerate Prisma Client |
| `npm run db:migrate` | Apply Prisma migrations (`prisma migrate deploy`) |
| `npm run db:seed` | Seed the initial admin user |

## Project Structure

```text
.
├── .env.example                 # Root plain-text environment template
├── AGENTS.md                    # Context for incoming engineers and AI agents
├── README.md                    # Project setup and overview
├── backend/
│   ├── .env.example             # Backend environment template
│   ├── docker-compose.yml       # Local PostgreSQL 16 service
│   ├── prisma/
│   │   ├── schema.prisma        # User and Transaction models
│   │   ├── migrations/          # SQL migrations with CHECK constraints and indexes
│   │   └── seed.ts              # Idempotent admin seeder
│   └── src/
│       ├── config/              # Startup env validation and typed config
│       ├── domain/              # Entities (Wallet invariants), value objects, policies, repository ports, errors
│       ├── application/         # Use cases and application ports
│       ├── infrastructure/      # Prisma adapters and security services
│       └── presentation/        # Controllers, DTOs, guards, filters, Swagger
└── docs/
    ├── TDD.md                   # Technical Design Document
    ├── openapi.yaml             # OpenAPI 3.0.3 contract
    ├── diagrams/                # Mermaid architecture diagrams
    ├── guidelines/              # Engineering and testing guidelines
    ├── DEVELOPMENT_PLAYBOOK.md  # Phase breakdown and verification plan
    ├── STANDARDS.md             # Coding, architecture, and commit standards
    └── PROGRESS.md              # Living phase status tracker
```

## Documentation

| Document | Purpose |
|---|---|
| [docs/TDD.md](docs/TDD.md) | Technical Design Document |
| [docs/openapi.yaml](docs/openapi.yaml) | OpenAPI 3.0.3 contract (served by Swagger UI at `/api/docs`) |
| [docs/diagrams/index.mdx](docs/diagrams/index.mdx) | Mermaid architecture diagrams |
| [docs/DEVELOPMENT_PLAYBOOK.md](docs/DEVELOPMENT_PLAYBOOK.md) | Phases, tasks, and verification approach |
| [docs/STANDARDS.md](docs/STANDARDS.md) | Coding, architecture, commit, and testing standards |
| [docs/guidelines/testing.md](docs/guidelines/testing.md) | Automated testing rules and conventions |
| [docs/PROGRESS.md](docs/PROGRESS.md) | Living progress tracker |
| [AGENTS.md](AGENTS.md) | Context for incoming engineers and AI agents |
