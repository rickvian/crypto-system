# Backend Review Guidelines

Consult this checklist after every backend commit before moving on.

## 1. Layer Decoupling Rules
This section is the single source of truth for clean architecture layering. docs/STANDARDS.md section 3 links here, and [architecture.md](./architecture.md) holds the bridge-then-refactor rule and the decision log.

| Layer | Folder (backend/src) | Owns | May depend on | Must not contain |
|---|---|---|---|---|
| Presentation | presentation/ (controllers, dto, guards, filters, swagger) | HTTP parsing, DTO validation, status codes, mapping domain errors to HTTP | application, domain errors | Business rules, Prisma, SQL |
| Application | application/ (use-cases, ports) | Orchestration: load through ports, call entity methods and policies, persist, transaction boundaries | domain | Business rules, Prisma, Express |
| Domain | domain/ (entities, value-objects, policies, repositories, errors) | Business concepts and invariants | nothing outside domain | NestJS, Prisma, HTTP, any I/O |
| Infrastructure | infrastructure/ (prisma, security) | Adapters that implement domain repository ports and application ports | domain, application ports, Prisma, bcrypt, JWT libs | Business rules, HTTP concerns |
| Config | config/ | Startup env validation and typed config | @nestjs/config | Business logic |

1. **Dependencies point inward:** `presentation -> application -> domain <- infrastructure`. Application calls domain ports; infrastructure implements them. Use cases receive ports through NestJS injection tokens so they can be unit-tested with fakes.
2. **Entities enforce domain invariants:** a rule that must always hold is enforced by the entity or value object that owns the state. `Wallet.debit(amount)` throws `InsufficientBalanceError` instead of letting a balance go below 0, and `Wallet.credit(amount)` throws `InvalidAmountError` past the DECIMAL(24,8) maximum (`domain/entities/wallet.entity.ts`). Stateless rules live in `domain/policies/` (for example `parseTopupAmount`, `assertSufficientBalance`) and exact money math in `domain/value-objects/money.ts` (bigint units of 10^-8).
3. **Use cases orchestrate only:** load and lock data through ports, call entity methods and policies for every business decision, persist the result, and own the transaction boundary. A use case may check that a recipient exists or order row locks; it never compares balances or does money arithmetic itself.
4. **Database constraints are the last line of defense:** PostgreSQL CHECK constraints (balance >= 0, amount > 0, transaction row shape) back up the domain rules and never replace them.
5. **No layer skipping:** no imports that bypass a layer (for example a controller importing a repository or `PrismaService`).

**Reference pattern (from Phase 1):** `HealthController` was decoupled from `PrismaService` behind the `DATABASE_HEALTH_PROBE` port in `backend/src/application/ports/database-health-probe.port.ts` (commit `99084a4`), keeping `presentation/` free of Prisma imports. Follow this same port-and-adapter pattern for every new feature.

### Layer Decoupling Commit Checklist
- [ ] Controllers contain only HTTP parsing, DTO validation, response formatting, status codes, and use-case calls.
- [ ] Zero `@prisma/client` or `PrismaService` imports exist in `src/presentation/`, `src/application/`, or `src/domain/`.
- [ ] Every controller calls an application use case or port rather than a concrete repository.
- [ ] Domain entities and errors have zero NestJS, Prisma, or HTTP framework imports.
- [ ] Every new business rule lives in an entity, value object, or domain policy with labelled unit tests; use cases contain no balance comparisons, money arithmetic, or validation rules.
- [ ] Any bridge follows [architecture.md](./architecture.md) section 1 and has a follow-up note in docs/PROGRESS.md.

## 2. Endpoints and API Contract
- [ ] Verify paths, HTTP methods, status codes, headers, and response shapes match `docs/openapi.yaml` and the Stoplight spec.
- [ ] Confirm additive extensions are clearly marked `[Extension]` and never break the six core endpoints.

## 3. Authentication and Authorization
- [ ] Confirm HS256 JWT verification (`algorithms: ['HS256']`), Bearer-first extraction with raw-header fallback only when no scheme prefix is present, and `401` when the token's user no longer exists.
- [ ] Verify role guards (`@Roles('ADMIN')`) protect all admin endpoints and return `403` for non-admin users.

## 4. Input Validation and Sanitization
- [ ] Verify global `ValidationPipe` (`whitelist: true, forbidNonWhitelisted: true, transform: true`) and DTO decorators reject invalid, missing, or unknown fields with `400`.
- [ ] Check numeric bounds (for example `0 < amount < 10000000` on topup and positive amounts on transfer) and UTF-8 byte limits on bcrypt passwords (<= 72 bytes).

## 5. Error Handling
- [ ] Confirm consistent error response shapes (`statusCode`, `message`, `error`) with no stack traces or internal DB details leaked.

## 6. Automated Tests
- [ ] Confirm tests follow [docs/guidelines/testing.md](./testing.md) (`[happy path]`, `[unhappy path]`, `[edge case]`).
- [ ] Verify `npm run build`, `npm run lint`, and `npm test` pass cleanly before moving on.
