# Backend Review Guidelines

Consult this checklist after every backend commit before moving on.

## 1. Layer Decoupling Rules
Enforce strict clean architecture with zero logic leaks across layers:
1. **Presentation layer (controllers, DTOs, guards, filters):** handle HTTP concerns only - request parsing, validation, response shaping, status codes, and calling application use cases or services. Zero business logic and zero database or ORM imports.
2. **Application and domain layers (use cases, services, entities, ports):** all business logic lives here. Must never import or reference Prisma, SQL, or any ORM.
3. **Infrastructure layer (repositories, Prisma mappers, security adapters):** database access is confined strictly to this layer. Upper layers depend only on domain or application interfaces and injection tokens (ports), never concrete Prisma types.
4. **No layer skipping:** no cross-layer imports that bypass an intermediate layer (for example, a controller importing a repository or Prisma service directly).
5. **Inward dependency direction:** dependencies must always point inward: `presentation -> application -> domain <- infrastructure`.

**Reference pattern (from Phase 1):** `HealthController` was decoupled from `PrismaService` behind the `DATABASE_HEALTH_PROBE` port in `backend/src/application/ports/database-health-probe.port.ts` (commit `99084a4`), keeping `presentation/` free of Prisma imports. Follow this same port-and-adapter pattern for every new feature.

### Layer Decoupling Commit Checklist
- [ ] Controllers contain only HTTP parsing, DTO validation, response formatting, status codes, and use-case calls.
- [ ] Zero `@prisma/client` or `PrismaService` imports exist in `src/presentation/`, `src/application/`, or `src/domain/`.
- [ ] Every controller calls an application use case or port rather than a concrete repository.
- [ ] Domain entities and errors have zero NestJS, Prisma, or HTTP framework imports.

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
