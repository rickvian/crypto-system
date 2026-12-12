# Backend Review Guidelines

Consult this checklist after every backend commit before moving on.

## 1. Endpoints and API Contract
- Verify paths, HTTP methods, status codes, headers, and response shapes match `docs/openapi.yaml` and the Stoplight spec.
- Confirm additive extensions are clearly marked `[Extension]` and never break the six core endpoints.

## 2. Authentication and Authorization
- Confirm HS256 JWT verification (`algorithms: ['HS256']`), Bearer-first extraction with raw-header fallback only when no scheme prefix is present, and `401` when the token's user no longer exists.
- Verify role guards (`@Roles('ADMIN')`) protect all admin endpoints and return `403` for non-admin users.

## 3. Input Validation and Sanitization
- Verify global `ValidationPipe` (`whitelist: true, forbidNonWhitelisted: true, transform: true`) and DTO decorators reject invalid, missing, or unknown fields with `400`.
- Check numeric bounds (for example `0 < amount < 10000000` on topup and positive amounts on transfer) and UTF-8 byte limits on bcrypt passwords (<= 72 bytes).

## 4. Error Handling and Architecture Boundaries
- Confirm consistent error response shapes (`statusCode`, `message`, `error`) with no stack traces or internal DB details leaked.
- Verify clean architecture boundaries: `domain/` has zero framework or Prisma imports, and `presentation/` accesses infrastructure only through application ports/use cases.

## 5. Automated Tests
- Confirm both happy paths and unhappy paths have unit tests and (where applicable) PostgreSQL integration tests.
- Verify `npm run build`, `npm run lint`, and `npm test` pass cleanly before moving on.
