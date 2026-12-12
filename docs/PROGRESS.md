# Progress Tracker

Living status for the Insignia Full-Stack take-home ("Tech Test_FS_OKTOBER 2024"). Update this file at the end of every phase (see [DEVELOPMENT_PLAYBOOK.md](./DEVELOPMENT_PLAYBOOK.md) section 1).

Last updated: 12 Dec 2026, 17:15 (UTC+7, Asia/Jakarta)

## Phase status

| Phase | Scope | Status |
|---|---|---|
| Phase 1 | Foundation and database | Done (awaiting Erick's review) |
| Phase 2 | Auth and users | Not Started |
| Phase 3 | Wallet operations | Not Started |
| Phase 4 | Transaction queries and admin views | Not Started |
| Phase 5 | Frontend dashboard and release | Not Started |

## Phase 1 - Foundation and database (Done)

### Docs locked
- TDD.md, openapi.yaml, and diagrams/ updated with the 4 spec fixes and 7 hardening items from the design review:
  1. GET /top_transactions_per_user returns TRANSFER rows only; credit index is (to_user_id, type, amount DESC).
  2. GET /top_users uses USER-role users LEFT JOIN outbound TRANSFER rows with COALESCE(SUM(amount), 0); zero-transfer users included (Stoplight example user890 = 0), seeded admin excluded.
  3. Money is DECIMAL(24,8); OpenAPI topup amount uses maximum 10000000 with exclusiveMaximum true and up to 8 decimals.
  4. GET /admin/analytics/summary has no topUsers (the Overview calls GET /top_users) and zero-fills dailyVolume.
  5. passport-jwt pinned to algorithms ['HS256']; JWT_SECRET must be at least 32 characters (enforced at startup in Phase 1).
  6. A valid JWT whose sub user no longer exists returns 401 (JwtStrategy.validate, Phase 2).
  7. Token extraction: Bearer first, raw JWT only when there is no scheme prefix, other schemes 401 (Phase 2).
  8. Dashboard keeps only the JWT in localStorage; user lives in AuthContext memory (Phase 5).
  9. Transactions table aborts stale requests with AbortController (Phase 5).
  10. bcrypt cost from BCRYPT_ROUNDS (default 10, 12 for production); used by the seed now.
  11. Global ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }) wired in Phase 1.
- Redocly CLI lint: 0 errors (3 accepted warnings: localhost server URL, /health has no 4xx response, proprietary license has no URL).
- Stoplight export with example values saved to [reference/stoplight-Assignment.yml](./reference/stoplight-Assignment.yml).

### Built
- **backend/** NestJS 11 + TypeScript 5.9 (strict) + Jest 30 + ESLint 9 + Prettier, in clean architecture folders: domain (entities, repositories, errors), application (use-cases, ports), infrastructure (prisma, security), presentation (controllers, dto, guards, filters, swagger), config.
- **Docker Compose:** PostgreSQL 16 (alpine) with a pg_isready healthcheck; backend/.env.example lists every variable.
- **Prisma:** schema with User (UUID id, username VARCHAR(64) UNIQUE, password_hash VARCHAR(72) nullable, role USER/ADMIN, balance DECIMAL(24,8) default 0, timestamps) and Transaction (UUID id, type TOPUP/TRANSFER, amount DECIMAL(24,8), from_user_id nullable FK, to_user_id FK, created_at).
- **Migration 0001_init:** enums, tables, CHECK (balance >= 0), CHECK (amount > 0), non-blank username CHECK, row-shape CHECK (TOPUP has no sender; TRANSFER has a sender different from the recipient), indexes users(username) UNIQUE, transactions(from_user_id, amount DESC), transactions(to_user_id, type, amount DESC), transactions(created_at DESC, id DESC), RESTRICT foreign keys. Verified against a real PostgreSQL 17 instance: applies cleanly, no drift from schema.prisma, and every CHECK rejects bad rows.
- **Seed:** prisma/seed.ts upserts the admin (role ADMIN, bcrypt hash with BCRYPT_ROUNDS); running it twice leaves one admin row.
- **Foundation:** fail-fast env validation (ConfigModule), PrismaService (connect/disconnect, SELECT 1 probe), global ValidationPipe, CORS for CORS_ORIGIN, Swagger UI serving docs/openapi.yaml at /api/docs (JSON at /api/docs-json), GET /health (200 or 503).

### Verification
- npx prisma validate and npx prisma generate: pass.
- npm run build: 0 TypeScript errors. npm run lint: 0 problems.
- npm test: 6 suites, 43 tests passing (env validation including whitespace/zero-TTL/CORS/72-byte UTF-8 edge cases, seed, PrismaService, ValidationPipe/CORS/Swagger setup, OpenAPI loader, health controller).
- Boot smoke test against a real database: GET /health 200 { status: ok, database: up }; /api/docs 200; /api/docs-json lists all 11 paths; a 31-character JWT_SECRET stops startup.

### Commits
```
d88b061 chore: initialize repository with .gitignore and README stub
654b9ab docs: add TDD, OpenAPI contract, Mermaid diagrams, and Stoplight reference export
5d3f4dd docs: add development playbook with phase-gate rule and verification layers
cf0d8fb docs: add engineering standards and AGENTS.md onboarding guide
7e90a69 docs: add progress tracker with Phase 1 in progress
6454b6c chore(backend): scaffold NestJS 11 app with TypeScript, Jest, ESLint, and Prettier
b55bf8a chore(backend): add clean architecture layer skeleton with domain entities
8a7815b chore(backend): add Docker Compose PostgreSQL 16 service and .env.example
a166eee feat(db): add Prisma schema for users and transactions with Decimal(24,8) money
ccc69bd feat(db): add initial SQL migration with CHECK constraints and query indexes
96368c2 feat(db): add idempotent admin seed with bcrypt and BCRYPT_ROUNDS
bf3c48c feat(config): add fail-fast startup env validation with unit tests
cb6db00 feat(foundation): add PrismaService with lifecycle hooks and health probe
2ebc8db feat(foundation): bootstrap global ValidationPipe and CORS with tests
0d8a20d feat(foundation): serve docs/openapi.yaml through Swagger UI at /api/docs
ed1c045 feat(foundation): add GET /health readiness endpoint with tests and contract entry
```
(plus the docs commit that marks Phase 1 done in this file)

### Decisions made in Phase 1
- NestJS 11 (CommonJS) instead of NestJS 12: 12 is ESM-only with Vitest and oxlint defaults, while the plan calls for Jest and ESLint. Prisma 6 (prisma-client-js) for the same stability reason. See STANDARDS.md section 8.
- Unknown request fields return 400 on all endpoints, including the six Stoplight endpoints (forbidNonWhitelisted).
- GET /health added as an Operations endpoint (documented in openapi.yaml and TDD 7.2.1).

## Next steps (Phase 2 - Auth and users), after Erick's go-ahead
1. Domain: UserRepository port, UsernameTakenError, InvalidCredentialsError.
2. Infrastructure: PrismaUserRepository (map P2002 to UsernameTakenError), BcryptPasswordHasher (BCRYPT_ROUNDS), JwtTokenService (@nestjs/jwt, HS256, JWT_EXPIRES_IN).
3. passport-jwt JwtStrategy: algorithms ['HS256'], custom extractor (Bearer first, raw JWT only without a scheme prefix), validate() loads the user and returns 401 when missing.
4. JwtAuthGuard, RolesGuard, @Roles('ADMIN').
5. Endpoints: POST /user (201 { token }, 400, 409), POST /auth/login (200 { token, user }, 400, 401), GET /auth/me (200, 401).
6. Unit tests for use cases and guards; integration tests against a throwaway PostgreSQL database.

## External blocker
- Railway trial expired: pick the Free or Hobby plan at https://railway.com/account/billing before the live Postgres and API can be deployed. This is the only human action needed; local work continues without it.

## Repository
- Chosen GitHub repository name: `crypto-system` (recorded locally; not created or pushed yet).
