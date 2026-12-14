# Engineering Standards - Insignia Crypto Wallet

These rules apply to every change in this repository, whether written by a person or an AI agent. The official Insignia assignment brief and Stoplight spec are the source of truth; nothing here may contradict them.

## 1. Source of truth and precedence
1. Insignia assignment brief and Stoplight spec ([reference/stoplight-Assignment.yml](./reference/stoplight-Assignment.yml)). The six Stoplight endpoints (paths, methods, field names, status codes) never change.
2. [TDD.md](./TDD.md) and [openapi.yaml](./openapi.yaml). Spec gaps are closed only with additive, documented extensions marked [Extension].
3. This file and [DEVELOPMENT_PLAYBOOK.md](./DEVELOPMENT_PLAYBOOK.md).

When code and docs disagree, fix the docs in the same pull request or phase (spec and TDD first, then code).

## 2. Industry-standard default rule (Erick's standing rule)
When the spec is silent on a mechanism, use the recognized ecosystem standard instead of a custom or homegrown pattern. Current defaults:

| Concern | Standard |
|---|---|
| Auth tokens | JWT (RFC 7519) signed with HS256 via @nestjs/jwt; passport-jwt verification pinned to algorithms ['HS256']; JWT_SECRET at least 32 characters |
| Token transport | Authorization: Bearer <token> (RFC 6750) first; raw JWT accepted only when the header has no scheme prefix; any other scheme returns 401 |
| Missing user on a valid JWT | JwtStrategy.validate() returns 401, never 500 |
| Authorization | NestJS RolesGuard with @Roles('ADMIN'), 403 for non-admins |
| Passwords | bcrypt with cost from BCRYPT_ROUNDS (10 dev/test, 12 production) |
| Validation | Global ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }) with class-validator DTOs |
| Config | @nestjs/config with fail-fast startup validation |
| Money | Prisma Decimal backed by PostgreSQL DECIMAL(24,8); never JavaScript floats for arithmetic |
| Concurrency | One DB transaction per balance change; SELECT ... FOR UPDATE ordered by id; CHECK (balance >= 0) |
| API docs | OpenAPI 3.0.3 file served with Swagger UI at /api/docs |
| Errors | NestJS HttpException shape { statusCode, message, error } |
| Frontend session | Only the JWT in localStorage; user data in React context memory |
| Frontend requests | Axios with AbortController for search, filter, and pagination |

Any deviation needs a row in TDD 8.5 (Alternatives) explaining why.

## 3. Clean architecture boundaries (backend/src)
| Layer | Folder | May depend on | Must not depend on |
|---|---|---|---|
| Domain | domain/ (entities, value-objects, policies, repositories ports, errors) | Nothing outside domain | NestJS, Prisma, HTTP |
| Application | application/ (use-cases, ports) | domain | Prisma, Express, controllers |
| Infrastructure | infrastructure/ (prisma, security) | domain, application ports, Prisma, bcrypt, JWT libs | presentation |
| Presentation | presentation/ (controllers, dto, guards, filters) | application, domain errors | Prisma directly |
| Config | config/ | @nestjs/config | business logic |

Dependencies point inward. Use cases receive ports through NestJS dependency injection tokens so they can be unit-tested with mocks.

Domain invariants (for example balance never below 0) live in domain entities, value objects, and policies, such as `Wallet.credit()` and `Wallet.debit()`. Use cases only orchestrate: load through ports, call entity methods, persist, and own the transaction boundary. Database CHECK constraints are the last line of defense.

## 4. Coding standards
- TypeScript strict mode; no `any` in new code without a comment explaining why.
- ESLint (typescript-eslint) and Prettier must pass; run `npm run lint` and `npm run format`.
- One class or concern per file; file names in kebab-case (`transfer.use-case.ts`).
- Async all the way: `async`/`await`, no blocking calls on the request path, independent queries in parallel with `Promise.all`.
- Explain non-obvious decisions with short comments; avoid restating the code.
- Secrets only from environment variables; `.env` is never committed, `.env.example` is.
- Docs use plain hyphens "-" only, never en or em dashes.

## 5. Commit discipline (Erick's commit rule)
- Every change lands as **small, meaningful, reviewable commits** that tell a clean story of progress. Never one big-bang commit.
- One logical step per commit (for example: add Prisma schema; add initial migration; add seed; add env validation; add health endpoint).
- Conventional Commits: `type(scope): summary` with types `feat`, `fix`, `docs`, `test`, `chore`, `refactor`. Summary in the imperative, under about 72 characters.
- Each commit builds and keeps existing tests green. Tests for a feature land in the same commit as the feature or the commit right after it.
- If a commit turns out too broad, split it before the phase is reported (interactive rebase on unpushed history only).
- `git log --stat` for a phase must read as a reviewable story.

## 6. Testing requirements
- Every endpoint and use case has happy-path and unhappy-path tests (status codes from the Stoplight spec and openapi.yaml).
- Backend: Jest unit tests with mocked ports; integration tests against a throwaway PostgreSQL database with real migrations; concurrency tests for transfers.
- Frontend: Vitest + React Testing Library + MSW; Playwright E2E against the deployed dashboard.
- A phase is not done until build (0 TypeScript errors), lint, and all tests pass.

## 7. Verification rules before reporting a phase
- `npx prisma validate` and `npx prisma generate` pass (when Prisma changed).
- `npm run build`, `npm run lint`, and `npm test` pass in backend/ (and frontend/ once it exists).
- `npx @redocly/cli lint docs/openapi.yaml` reports 0 errors (when the contract changed).
- `git status` is clean and [PROGRESS.md](./PROGRESS.md) is updated.

## 8. Tooling versions
- Node.js 24, NestJS 11 (CommonJS, the long-standing Nest toolchain with first-class Jest support), TypeScript 5.9, Jest 30 with ts-jest, ESLint 9 flat config, Prettier 3, Prisma 6 (prisma-client-js generator), PostgreSQL 16 in Docker Compose.
- NestJS 12 ships as ESM-only with Vitest and oxlint by default; it was not used because the assignment plan calls for Jest and ESLint and the Jest ESM path is still experimental.
