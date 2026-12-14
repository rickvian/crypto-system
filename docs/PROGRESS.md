# Progress Tracker

Living status for the Insignia Full-Stack take-home ("Tech Test_FS_OKTOBER 2024"). Update this file at the end of every phase (see [DEVELOPMENT_PLAYBOOK.md](./DEVELOPMENT_PLAYBOOK.md) section 1).

Last updated: 12 Dec 2026, 17:35 (UTC+7, Asia/Jakarta)

## Phase status

| Phase | Scope | Status |
|---|---|---|
| Phase 1 | Foundation and database | Done (awaiting Erick's review) |
| Phase 1A | Guideline Compliance Audit | Done (awaiting Erick's review) |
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

### Refactor - Domain entity invariants (14 Dec 2026)
Requested by Erick to make clean architecture layering explicit and have the domain entity enforce the balance rule.
- **Wallet entity** (backend/src/domain/entities/wallet.entity.ts): `Wallet.restore(userId, balance)`, `credit(amount)`, `debit(amount)`. debit throws InsufficientBalanceError instead of going below 0; credit throws InvalidAmountError past the DECIMAL(24,8) maximum; both reject amounts that are not greater than 0 with at most 8 decimals. The `User` interface is unchanged.
- **Money and amount policy** (domain/value-objects/money.ts, domain/policies/amount.policy.ts, InsufficientBalanceError, InvalidAmountError) ported byte-identical from Phase 3, so later merges stay clean.
- **Docs:** layer READMEs, README folder map, diagram 03 arrows (Application calls Domain ports, Infrastructure implements them), TDD 7 decision table, 7.1.2, 7.4.2, 7.5.3, 7.10, and STANDARDS.md section 3.
- **Guidelines:** docs/guidelines/backend.md section 1 is now the single source of truth for the four layers, entity invariants, and orchestration-only use cases (STANDARDS.md section 3 links to it); new docs/guidelines/architecture.md holds the bridge-then-refactor rule and the decision log.
- **Verification:** npm run build 0 errors, npm run lint 0 problems, npm test 9 suites, 89 tests passing (51 before).

## Phase 1A - Guideline Compliance Audit (Done, awaiting Erick's review)

Retroactive audit of all Phase 1 backend code (commits d88b061 through ed1c045, plus a74acc4 and 99084a4) against docs/guidelines/backend.md, database.md, frontend.md (no frontend code exists yet, so not applicable), testing.md, and the Review Guidelines and Commit Review Rule in AGENTS.md. Audited with a real PostgreSQL 17 instance: `prisma migrate deploy` applies cleanly, `prisma migrate diff` reports no drift, and running the seed twice leaves one admin row.

**Result: 9 findings (1 decoupling, 0 database, 6 test naming, 2 other). All resolved.**

### Findings

| ID | Category | File | Violation | Status |
|---|---|---|---|---|
| A1 | Layer decoupling | backend/src/infrastructure/prisma/prisma.service.ts | PrismaService served the DATABASE_HEALTH_PROBE port only structurally; it did not declare `implements DatabaseHealthProbe`, so the adapter-to-port link was not checked by the compiler (backend.md 1.3 and 1.5). | Resolved in c4925ca |
| B1 | Test naming | backend/src/config/env.validation.spec.ts | 18 tests had no [happy path], [unhappy path], or [edge case] label (testing.md 1). | Resolved in a1f95bf |
| B2 | Test naming | backend/src/app.setup.spec.ts | 9 tests without labels. | Resolved in a1f95bf |
| B3 | Test naming | backend/prisma/seed.spec.ts | 7 tests without labels. | Resolved in a1f95bf |
| B4 | Test naming | backend/src/presentation/swagger/openapi-document.spec.ts | 4 tests without labels. | Resolved in a1f95bf |
| B5 | Test naming | backend/src/infrastructure/prisma/prisma.service.spec.ts | 3 tests without labels. | Resolved in a1f95bf |
| B6 | Test naming | backend/src/presentation/controllers/health.controller.spec.ts | 2 tests without labels. | Resolved in a1f95bf |
| C1 | Other (testing) | backend/prisma/seed.spec.ts | No test for the 72-UTF-8-byte password limit, the 64-character username limit, or BCRYPT_ROUNDS bounds in readSeedOptions; no edge case test for seed idempotency (testing.md 1, 2, 3 and database.md 5); the only seedAdmin test asserted mock call arguments instead of an observable outcome. | Resolved in b115540 |
| C2 | Other (testing) | backend/src/presentation/controllers/health.controller.spec.ts | GET /health had a happy path and an unhappy path test but no [edge case] test (testing.md 3). | Resolved in ec8d359 |

### Checked with no violation
- **Decoupling:** zero @prisma/client or PrismaService imports in src/presentation, src/application, or src/domain; HealthController depends only on the DATABASE_HEALTH_PROBE port; domain entities and DomainError have no NestJS, Prisma, or HTTP imports; dependencies point inward.
- **Database:** schema.prisma and 0001_init match (types, enums, @map names, indexes, RESTRICT foreign keys); CHECK constraints for balance, amount, non-blank username, and row shape are present; every foreign key is covered by an index; indexes match docs/TDD.md 7.1.2.1; no queries exist yet, so no N+1, pagination, or locking issues; the seed is idempotent.
- **Other:** zero en or em dashes in the repository; TypeScript strict mode and no-explicit-any enforced; ValidationPipe is global with whitelist, forbidNonWhitelisted, and transform.

### Observation (not a guideline breach, not changed)
- `package.json#prisma` (the seed command) prints a Prisma 7 deprecation warning. Migrating to `prisma.config.ts` belongs to a later dependency upgrade.

### Verification
- npm run build: 0 TypeScript errors. npm run lint: 0 problems. npm test: 6 suites, 51 tests passing (43 existing, all now labelled, plus 8 new).
- Every `it(...)` in backend/src and backend/prisma carries a label.

### Commits
```
c4925ca refactor(infrastructure): declare PrismaService as the DatabaseHealthProbe adapter
a1f95bf test(backend): label every existing test with happy path, unhappy path, or edge case
b115540 test(seed): cover password byte limit, bounds, bcrypt hash, and idempotent upsert
ec8d359 test(health): add recovery edge case after a 503 response
```
(plus the docs commit that records this section)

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
