# Progress Tracker

Living status for the Insignia Full-Stack take-home ("Tech Test_FS_OKTOBER 2024"). Update this file at the end of every phase (see [DEVELOPMENT_PLAYBOOK.md](./DEVELOPMENT_PLAYBOOK.md) section 1).

Last updated: 25 Dec 2026, 14:50 (UTC+7, Asia/Jakarta)

## Phase status

| Phase | Scope | Status |
|---|---|---|
| Phase 1 | Foundation and database | Done ([PR #1](https://github.com/rickvian/crypto-system/pull/1) open) |
| Phase 1A | Guideline Compliance Audit | Done (included in [PR #1](https://github.com/rickvian/crypto-system/pull/1)) |
| Phase 2 | Auth and users | Done ([PR #2](https://github.com/rickvian/crypto-system/pull/2) open) |
| Phase 3 | Wallet operations | Done ([PR #3](https://github.com/rickvian/crypto-system/pull/3) open) |
| Phase 4 | Transaction queries and admin views | Done ([PR #4](https://github.com/rickvian/crypto-system/pull/4) open) |
| Phase 4A | Frontend React guideline | Done ([PR #5](https://github.com/rickvian/crypto-system/pull/5) open) |
| Phase 5 | Frontend dashboard and release | Done ([PR #6](https://github.com/rickvian/crypto-system/pull/6) open) |
| Phase 6 | Simplification | Done ([PR #7](https://github.com/rickvian/crypto-system/pull/7) open) |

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

## Phase 1A - Guideline Compliance Audit (Done)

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

## Phase 2 - Auth and users (Done, PR #2 open)

Branch: `phase-2-auth-users` (see [guidelines/git-branching.md](./guidelines/git-branching.md)). Manual verification steps: [checklists/phase-2-checklist.md](./checklists/phase-2-checklist.md).

### Built
- **Domain:** `UserRepository` port and `USER_REPOSITORY` token (findById, findByUsername, create); credential policy (username trimmed, 1-64 characters; password 8 characters to 72 UTF-8 bytes); errors `UsernameTakenError`, `InvalidCredentialsError`, `InvalidUserInputError`, `AuthenticatedUserNotFoundError` on the existing `DomainError` base. No NestJS, Prisma, or HTTP imports.
- **Application:** ports `PASSWORD_HASHER` and `TOKEN_SERVICE`; `AuthenticatedUser`; use cases `RegisterUserUseCase` (USER role, balance 0, optional bcrypt password, returns `{ token }`), `LoginUseCase` (one 401 for unknown user, passwordless user, wrong password, or a password over 72 bytes; returns `{ token, user }`), `GetCurrentUserUseCase` (`{ id, username, role }`). No Prisma or Express imports.
- **Infrastructure:** `PrismaUserRepository implements UserRepository` (P2002 to `UsernameTakenError`; a non-UUID id returns null instead of a Prisma error), bound in the global `PrismaModule`; `BcryptPasswordHasher implements PasswordHasher` (BCRYPT_ROUNDS); `JwtTokenService implements TokenService` (@nestjs/jwt, HS256, JWT_SECRET, JWT_EXPIRES_IN where a bare number means seconds); `JwtStrategy` (passport-jwt, `algorithms: ['HS256']`, Bearer first through `ExtractJwt.fromAuthHeaderAsBearerToken()`, raw JWT only when the header has no scheme and has the compact JWT shape, `validate()` loads the user and returns 401 when it is gone).
- **Presentation:** `RegisterUserDto` and `LoginDto` (class-validator, matching docs/openapi.yaml), `MaxUtf8Bytes` validator, global `DomainExceptionFilter` (400, 401, 409; unmapped domain errors become 500 without leaking the message), `JwtAuthGuard` (always the `{ statusCode, message, error }` 401 body), `RolesGuard` + `@Roles()` (401 without a user, 403 for a missing role), `@CurrentUser()`, `UserController` (POST /user) and `AuthController` (POST /auth/login, GET /auth/me). No Prisma imports and no business logic.
- **Composition:** `src/modules/auth.module.ts` (JwtModule, PassportModule, hasher, token service, strategy, login and current-user use cases) and `src/modules/user.module.ts` (register use case), imported by `AppModule`.
- **Contract:** docs/openapi.yaml now states the 72-UTF-8-byte password limit and null rejection on POST /user, and username trimming plus the over-72-byte 401 on POST /auth/login.
- **Tests:** real-PostgreSQL integration harness (`npm run test:integration`, config in backend/test/jest-integration.json) that creates a throwaway database, applies 0001_init with `prisma migrate deploy`, runs the seed, and drops the database afterwards.

### Verification
- `npm run build`: 0 TypeScript errors. `npm run lint`: 0 problems.
- `npm test` (unit): 12 suites, 80 tests passing (51 from Phase 1 and 1A, 29 new).
- `npm run test:integration` (real PostgreSQL 17): 3 suites, 43 tests passing (POST /user 14, auth login and me 25, RolesGuard 4). Every throwaway database is dropped after the run.
- Every Phase 2 commit type-checks on its own (`tsc --noEmit` per commit).
- Boot smoke test against a migrated and seeded database: POST /user 201 and 409, POST /auth/login 200 for admin and 401 for a wrong password, GET /auth/me 200 for Bearer and raw tokens and 401 for Basic or no header, /api/docs 200.

### Commits
```
9831099 chore(backend): add @nestjs/jwt, @nestjs/passport, and passport-jwt for auth
b2ec097 docs(contract): document username trimming and 72-byte password rule for auth
c16480b feat(domain): add UserRepository port, credential policy, and auth domain errors
15b6b13 feat(application): add PasswordHasher and TokenService ports and AuthenticatedUser
e4c972a feat(application): add register, login, and current-user use cases
e11dc06 feat(infrastructure): add PrismaUserRepository mapping P2002 to UsernameTakenError
bc005fc feat(infrastructure): add bcrypt password hasher and HS256 JWT token service
57a8ccd feat(infrastructure): add HS256 JwtStrategy with Bearer-first token extractor
65e3e68 feat(presentation): add JwtAuthGuard, RolesGuard, @Roles, and @CurrentUser
02eb4a4 docs(guidelines): add git branching and PR workflow rules
0f37749 feat(presentation): add global DomainExceptionFilter for 400, 401, and 409 errors
5ca9527 feat(presentation): add register and login DTOs matching the OpenAPI contract
8a10c95 feat(auth): add POST /user, POST /auth/login, GET /auth/me and wire Auth and User modules
2d92de3 test(integration): add throwaway PostgreSQL harness and test:integration script
b87ff1d test(integration): cover POST /user against real PostgreSQL
da7d43d test(integration): cover POST /auth/login and GET /auth/me token handling
3c5fde3 test(integration): cover RolesGuard with @Roles(ADMIN) on a probe route
23601bb docs(checklist): add Phase 2 manual verification checklist
```
(plus the docs commit that records this section)

### Notes for review
- @nestjs/jwt and @nestjs/passport are pinned to 11.x: their 12.x releases are ESM-only (Nest 12 line) and fail to load in this CommonJS NestJS 11 app.
- No admin endpoint exists until Phase 4, so the RolesGuard integration test mounts a test-only probe route with the same `JwtAuthGuard` + `RolesGuard` + `@Roles(ADMIN)` stack.
- The role used by RolesGuard comes from the users row loaded by `JwtStrategy.validate()`, so a role change applies to existing tokens.
- Username and password rules live in the domain policy (used by the use cases) and are mirrored by the DTO decorators for HTTP 400 messages; `config/env.validation.ts` keeps its own copy of the UTF-8 byte validator so config does not import presentation code.
- Login does not run a dummy bcrypt compare for unknown users, so response timing can hint whether a username exists. Rate limiting and timing hardening stay post-MVP (docs/TDD.md section 4, Out of scope).

## Phase 3 - Wallet operations (Done, PR #3 open, pending review)

Branch: `phase-3-wallet-operations` (from `phase-2-auth-users` at 9ac9e0a). Manual verification steps: [checklists/phase-3-checklist.md](./checklists/phase-3-checklist.md).

### Built
- **Contract first:** docs/openapi.yaml and docs/TDD.md 7.5.1 now state how amounts are parsed (JSON number, at most 8 decimals, exponent notation expanded), that to_username is trimmed, the transfer error order (401, 400 body, 404, 400 self-transfer, 400 insufficient balance), and that a credit past the DECIMAL(24,8) maximum returns 400. Redocly lint: 0 errors (the same 3 accepted warnings).
- **Domain:** `money.ts` (exact decimal strings and bigint units of 10^-8, exponent-safe parsing, JSON number mapper), `amount.policy.ts` (topup 0 < amount < 10000000, transfer amount > 0, at most 8 decimals, sufficient balance, balance capacity), errors `InvalidAmountError`, `InsufficientBalanceError`, `SelfTransferError`, `RecipientNotFoundError`, and the `WalletRepository` port with a `WalletTransactionScope` (find recipient, lock wallets in id order, credit, debit, record ledger rows). No NestJS, Prisma, or HTTP imports.
- **Application:** `GetBalanceUseCase` (200 { balance } as a JSON number), `TopupUseCase` (lock row, capacity check, credit, TOPUP row), `TransferUseCase` (resolve recipient, self-transfer check, lock both rows in id order, sufficient-balance check under the lock, debit, credit, TRANSFER row). The business rules live here and in the domain; the adapter only does persistence.
- **Infrastructure:** `PrismaWalletRepository` bound to `WALLET_REPOSITORY` in the global PrismaModule. One `prisma.$transaction` per balance change (maxWait 10 s, timeout 15 s), `SELECT id, balance FROM users WHERE id IN (...) ORDER BY id ASC FOR UPDATE`, atomic `increment`/`decrement` with `Prisma.Decimal`, and `toFixed()` so balances never come back in exponent notation.
- **Presentation:** `WalletController` (GET /balance, POST /topup 204, POST /transfer 204, all behind `JwtAuthGuard`), `TopupDto` and `TransferDto`, a `@MaxDecimalPlaces` validator, and DomainExceptionFilter mappings (400 for amount, balance, and self-transfer errors; 404 for an unknown recipient). `WalletModule` is wired into `AppModule`.
- **Tests:** in-memory WalletRepository test double (excluded from the production build) for the use-case unit tests; four real-PostgreSQL integration suites including the concurrency races.

### Verification
- `npx prisma validate`: pass (no schema or migration change in this phase).
- `npm run build`: 0 TypeScript errors. `npm run lint`: 0 problems. Prettier check: clean.
- `npm test` (unit): 16 suites, 153 tests passing (80 from Phase 2, 73 new).
- `npm run test:integration` (real PostgreSQL 17): 7 suites, 101 tests passing (43 from Phase 2, 58 new: GET /balance 10, POST /topup 18, POST /transfer 26, concurrency 4). Every throwaway database is dropped afterwards.
- Concurrency: 20 parallel transfers of 10 from a balance of 100 give exactly ten 204 and ten 400 with a final balance of 0; 25 parallel transfers of 7.5 give thirteen 204 and twelve 400 with the total conserved and the ledger sum matching; 20 interleaved A -> B and B -> A transfers all return 204 with no deadlock; 10 topups and 10 transfers in parallel end at the exact expected balance (100.0000001).
- Mutation check: removing `FOR UPDATE` from the lock query makes 3 of the 4 concurrency tests fail, so the suite detects a missing lock.
- Zero en or em dashes in changed files.

### Commits
```
5f29af6 docs(contract): document wallet amount parsing, transfer error order, and balance capacity
d8a5aa3 feat(domain): add wallet errors and WalletRepository port with ordered row locks
9588e77 feat(domain): add exact money helpers and topup/transfer amount policy with unit tests
de4e8dd feat(application): add get-balance, topup, and transfer use cases with in-memory port tests
3bd03fb feat(infrastructure): add PrismaWalletRepository with id-ordered FOR UPDATE locks
f69dd81 feat(presentation): map wallet domain errors to 400 and 404 in DomainExceptionFilter
ddc2a8d feat(presentation): add topup and transfer DTOs with an exponent-safe decimal-places validator
6cb650f feat(wallet): add GET /balance, POST /topup, POST /transfer and wire WalletModule
f149ea9 test(integration): cover GET /balance against real PostgreSQL
44699c3 test(integration): cover POST /topup amounts, boundaries, and rejections
41f02af test(integration): cover POST /transfer happy, unhappy, and error-order paths
65dd782 test(integration): add parallel double-spend, bidirectional, and topup-transfer races
f203339 docs(checklist): add Phase 3 wallet operations manual verification checklist
```
(plus the docs commit that records this section)

### Notes for review
- class-validator's `IsNumber({ maxDecimalPlaces })` reads `String(value)` and throws a TypeError on exponent notation such as `1e-8` (a 500). The DTOs use a custom `@MaxDecimalPlaces` that counts places on the exact decimal form instead, and the domain policy repeats the check.
- Amounts are converted from the JSON number with JavaScript's shortest round-trip string, which equals the literal the client sent for up to 15 significant digits. Larger literals are limited by JSON number precision, the accepted risk already in docs/TDD.md 7.8.
- The recipient lookup runs before the locks (no lock needed to read an id); the sufficient-balance check runs only after both rows are locked, so it always sees committed balances.
- Topup also locks the caller's row (instead of a bare atomic increment) so it can return 400 when a credit would overflow DECIMAL(24,8) and 401 when the user vanished mid-request.
- Swagger UI keeps serving docs/openapi.yaml (Phase 1 decision), so the new DTOs carry class-validator decorators only, matching the Phase 2 DTOs.
- PR into main shows Phase 1 and Phase 2 commits too, because PRs #1 and #2 are still unmerged.

### Refactor - Use cases call the Wallet entity (14 Dec 2026)
- TopupUseCase and TransferUseCase now restore a `Wallet` from each locked row and call `Wallet.credit()` / `Wallet.debit()`; they no longer call `assertSufficientBalance` or `assertWithinBalanceCapacity` directly. The bridge described in docs/guidelines/architecture.md section 1 is closed on this branch, so no Phase 3A follow-up is needed.
- Error order (401, 400 body, 404 recipient, 400 self-transfer, 400 insufficient balance, 400 capacity), the HTTP contract, and the id-ordered SELECT ... FOR UPDATE locking are unchanged.
- Verification: npm run build 0 errors, npm run lint 0 problems, npm test 17 suites, 160 tests (153 before plus 7 Wallet entity tests), npm run test:integration 7 suites, 101 tests against PostgreSQL 17.

## Phase 4 - Transaction queries and admin views (Done)

### Built
- **Domain:** TransactionQueryRepository port (TRANSACTION_QUERY_REPOSITORY token) and pure policies for ISO 8601 date-range parsing (date-range.policy.ts) and UTC daily volume zero-filling plus typeBreakdown normalization (analytics.policy.ts).
- **Application:** GetTopTransactionsPerUserUseCase, GetTopUsersUseCase, ListAdminTransactionsUseCase, and GetAdminAnalyticsSummaryUseCase orchestrating solely through TransactionQueryRepository.
- **Infrastructure:** PrismaTransactionQueryRepository bound in PrismaModule:
  - findTopTransactionsForUser splits debit and credit TRANSFER branches with UNION ALL so both composite indexes are used, ordered by ABS(amount) DESC, created_at DESC, id DESC, limit 10.
  - findTopUsers LEFT JOINs USER-role accounts with outbound TRANSFER rows (COALESCE(SUM(amount), 0)), ordered by transacted_value DESC, username ASC, limit 10; includes zero-transfer users and excludes ADMIN accounts.
  - findAdminTransactions supports pagination, case-insensitive partial search on sender or recipient username, type filter, inclusive ISO 8601 date bounds (exclusive next-day midnight for date-only toDate), and stable sorting with id as final tie-breaker.
  - getAnalyticsSummary aggregates USER-role count, type breakdown, and UTC daily volume in [windowStart, windowEnd).
- **Presentation and modules:** ParseQueryInt strict integer transformer, ListAdminTransactionsQueryDto, AdminAnalyticsSummaryQueryDto, ReportsController (GET /top_transactions_per_user, GET /top_users behind JwtAuthGuard), AdminController (GET /admin/transactions, GET /admin/analytics/summary behind JwtAuthGuard + RolesGuard with @Roles(Role.ADMIN)), ReportsModule, AdminModule, and AppModule wiring.

### Verification
- npm run build: 0 TypeScript errors.
- npm run lint: 0 problems (0 errors, 0 warnings).
- npm test: 21 suites, 184 tests passing (160 before plus 24 new Phase 4 unit tests).
- npm run test:integration: 9 suites, 115 tests passing against PostgreSQL 17 (101 before plus 14 new Phase 4 integration tests).

### Commits
```
9cf23bc feat(domain): add transaction query port and date/analytics policies
5857669 feat(application): add use cases for top transactions, top users, and admin queries
82c7fbd feat(infrastructure): implement PrismaTransactionQueryRepository and bind port
0979351 feat(presentation): add Phase 4 query DTOs, reports and admin controllers, and modules
e962f5f test(integration): add PostgreSQL integration tests for Phase 4 endpoints
```
(plus the docs commit that records this section)

### Notes for review
- totals.users in GET /admin/analytics/summary counts USER-role wallet accounts (excluding the seeded ADMIN operator account), matching GET /top_users.
- Date-only toDate (YYYY-MM-DD) uses an exclusive next-day UTC midnight bound (< nextDayStart) so PostgreSQL TIMESTAMPTZ(6) microsecond timestamps late in the day are always included; inverted ranges (fromDate > toDate) and impossible calendar dates (such as 2026-02-30) return 400.
- typeBreakdown always returns both TOPUP and TRANSFER in deterministic order (0 count and 0 volume when absent) so dashboard charts render cleanly on empty data.
- PR into main shows Phase 1, Phase 2, and Phase 3 commits too, because PRs #1-#3 are still unmerged.

## Phase 4A - Frontend React guideline (Done)

Branch: `phase-4a-frontend-react-guideline` from `phase-4-queries-admin`, [PR #5](https://github.com/rickvian/crypto-system/pull/5).

### Written
- **New docs/guidelines/frontend-react.md:** React anti-patterns with bad/good snippets (functional updaters, no derived state in useEffect, AbortController cancellation of stale requests, stable list keys, stable effect dependencies, no state mutation), the layered frontend/src structure and dependency direction, dependency injection through ServicesProvider and useServices() with TokenStorage and API service interfaces, the token rule (only the JWT in localStorage, user in AuthContext memory), antd and MUI X Charts import boundary, and a Phase 5 PR checklist.
- **docs/guidelines/frontend.md:** now links to frontend-react.md; its State Management checks (JWT storage, AbortController) moved there so the rule is written once.
- **AGENTS.md:** lists frontend-react.md alongside the other guidelines.

### Commits
```
99a13c8 docs(guidelines): add Frontend React guideline for Phase 4A
7333745 docs(guidelines): link frontend.md to the React guideline and drop overlap
3658fcf docs: list frontend-react.md in AGENTS.md
```
(plus the docs commit that records this section)

## Phase 5 - Frontend dashboard and release (Done)

### Built
- **frontend/** Vite + React 19 + TypeScript (strict) + Ant Design + Axios + React Router + MUI X Charts (`@mui/x-charts`) + Vitest + React Testing Library.
- **Layered structure (`frontend/src/`):** `types/`, `services/` (`TokenStorage`, Axios `http-client` with 401 handling excluding `POST /auth/login`, `auth.api`, `reports.api`, `admin.api`), `context/` (`ServicesProvider` DI container, `AuthContext` keeping user profile in memory and hydrating via `GET /auth/me`), `hooks/` (`useAdminAnalytics`, `useAdminTransactions` with `AbortController`), `components/` (`AppLayout`, `ProtectedRoute` with non-admin 403 + Sign Out, `SummaryKpiCards`, `DailyVolumeChart`, `TypeBreakdownChart`, `TopUsersChart`, `TransactionsFilters`, `TransactionsTable` with `rowKey="id"`), and `pages/` (`LoginPage`, `OverviewPage`, `TransactionsPage`).
- **Final deliverables:** Added `docs/ARCHITECTURE_BRIEF.md` (with Mermaid system, concurrency, and frontend diagrams plus interview Q&A) and updated root `README.md` for both backend and frontend.

### Verification
- **Frontend:** `npm run build` (0 errors), `npm run lint` (0 errors, 0 warnings), `npm test` (4 suites, 22 tests passed; every test labelled `[happy path]`, `[unhappy path]`, or `[edge case]`).
- **Backend:** `npm run build` (0 errors), `npm run lint` (0 errors, 0 warnings), `npm test` (21 suites, 184 unit tests passed; 9 suites, 115 integration tests verified in Phase 4).

### All 6 Assignment Deliverables Complete
1. `README.md` (backend + frontend setup, run, test commands, seeded admin info)
2. `docs/TDD.md` (Technical Design Document)
3. `docs/openapi.yaml` + Swagger UI at `http://localhost:9000/api/docs`
4. Full-stack codebase (`backend/` and `frontend/`)
5. Automated unit and integration tests (`backend/` Jest + Supertest/Postgres, `frontend/` Vitest + RTL)
6. `docs/ARCHITECTURE_BRIEF.md` + `docs/diagrams/` (architecture teaching brief with Mermaid diagrams)

## Phase 6 - Simplification (Done)

Requested by Erick: simplify features, schema, frontend, and backend so the project fulfils the requirements and plus points without over-engineered schema, code, or low-value unit tests.

### Requirement check
- **Backend:** all 6 Stoplight endpoints (`POST /user`, `GET /balance`, `POST /topup`, `POST /transfer`, `GET /top_transactions_per_user`, `GET /top_users`) plus the extensions (`POST /auth/login`, `GET /auth/me`, `GET /admin/transactions`, `GET /admin/analytics/summary`, `GET /health`) keep their contract; NestJS, PostgreSQL, Prisma, clean architecture, Swagger UI, and balance never below 0 are unchanged.
- **Frontend:** React, Ant Design, Axios, MUI X Charts, username/password login, paginated searchable/filterable/sortable transactions, and charts are unchanged.
- **Schema:** `backend/prisma/schema.prisma` and `0001_init/migration.sql` were already minimal (2 tables, 2 enums, CHECK constraints, targeted indexes) and stay untouched.

### Simplified
- **Seed:** removed the test-only `SeedUserDelegate`, `PasswordHasher`, and injectable hash argument from `prisma/seed.ts`; the seed stays idempotent and reads `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `BCRYPT_ROUNDS`.
- **Backend code:** merged the 9 files in `domain/errors/` into `domain.errors.ts`; inlined the balance and capacity checks in `Wallet.credit()` / `Wallet.debit()` and removed the unused bridge functions from `amount.policy.ts`; `GET /auth/me` now returns the user already loaded by `JwtStrategy` (removed `GetCurrentUserUseCase`, same `{ id, username, role }` response); folded `trim-string.ts` and `amount-number-options.ts` into `dto-helpers.ts`; `config/env.validation.ts` reuses `MaxUtf8Bytes`; removed the unused `Transaction` interface.
- **Backend fix:** `GET /admin/transactions` caps `page` at 1000000, so huge page numbers return 400 instead of a database error.
- **Frontend code:** moved `getTopUsers` into `admin.api.ts` (removed `reports.api.ts`), so `ServicesProvider` injects 3 services (`tokenStorage`, `authApi`, `adminApi`); removed the unused `handleUnauthorized` context value, the unused `children` branch in `ProtectedRoute`, the empty `ConfigProvider`, and a redundant login redirect check.
- **Tests:** removed mock-heavy backend unit suites that duplicated the real-PostgreSQL integration suites (use cases with in-memory repositories, DTO decorator suites, seed, Prisma service, health controller, roles guard, app setup, JWT options). Kept the 10 pure-logic unit suites and all 9 integration suites, and added a `GET /health` 200 check and a `page=922337203685477600` 400 check. Consolidated frontend tests into 4 suites and added an empty-login validation test.

### Verification
- **Backend:** `npm run build`, `npm run lint`, `npm test` (10 suites, 85 unit tests), `npm run test:integration` (9 suites, 116 integration tests).
- **Frontend:** `npm run build`, `npm run lint`, `npm test` (4 suites, 27 tests).
- Every test is labelled `[happy path]`, `[unhappy path]`, or `[edge case]`.

## External blocker (live URL)
- **Deploy:** follow [DEPLOYMENT.md](./DEPLOYMENT.md). Railway **Free** ($0/month, $5 usage credits, no card) is enough for API + Postgres; static dashboard on Railway Website or Vercel.
- If a **30-day trial** ended, open https://railway.com/account/billing and select **Free** (or **Hobby** for always-on). Reviewers still need repo access if the GitHub repo is private.

## Repository
- GitHub (private): https://github.com/rickvian/crypto-system
- Pull requests into `main` (kept open until Erick confirms a merge):
  - Phase 1 (and 1A): [PR #1](https://github.com/rickvian/crypto-system/pull/1) from `phase-1-foundation`
  - Phase 2: [PR #2](https://github.com/rickvian/crypto-system/pull/2) from `phase-2-auth-users`
  - Phase 3: [PR #3](https://github.com/rickvian/crypto-system/pull/3) from `phase-3-wallet-operations`
  - Phase 4: [PR #4](https://github.com/rickvian/crypto-system/pull/4) from `phase-4-queries-admin`
  - Phase 4A: [PR #5](https://github.com/rickvian/crypto-system/pull/5) from `phase-4a-frontend-react-guideline`
  - Phase 5: [PR #6](https://github.com/rickvian/crypto-system/pull/6) from `phase-5-frontend-dashboard`
  - Phase 6: [PR #7](https://github.com/rickvian/crypto-system/pull/7) from `phase-6-simplification`
