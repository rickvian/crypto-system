# Phase 2 Manual Verification Checklist - Auth and users

Step-by-step checks Erick can run by hand against a local API, plus the list of automated tests that cover the same behaviour. Every item carries a `[happy path]`, `[unhappy path]`, or `[edge case]` label (docs/guidelines/testing.md).

## 0. Setup

```bash
cd backend
cp .env.example .env                     # plain-text practice values: admin / admin12345
docker compose up -d db                  # PostgreSQL 16 on localhost:5432
npm ci
npx prisma migrate deploy && npx prisma db seed
npm run start:dev                        # http://localhost:9000, Swagger UI at /api/docs
```

In a second terminal:

```bash
export API=http://localhost:9000
json() { curl -s -w '  HTTP %{http_code}\n' -H 'Content-Type: application/json' "$@"; }
```

Error bodies always use the NestJS shape `{ statusCode, message, error }` (key order may differ).

## 1. POST /user - registration

| # | Label | Command | Expected |
|---|---|---|---|
| 1.1 | [happy path] | `json -X POST $API/user -d '{"username":"alice"}'` | 201, body is exactly `{ "token": "<jwt>" }` |
| 1.2 | [happy path] | `json -X POST $API/user -d '{"username":"bob","password":"correct-horse-battery"}'` | 201 `{ token }`; in the DB `users.password_hash` for bob starts with `$2b$` (bcrypt), never the plain password |
| 1.3 | [edge case] | `json -X POST $API/user -d '{"username":"  carol  "}'` | 201; the stored username is `carol` (trimmed) |
| 1.4 | [unhappy path] | Repeat 1.1 | 409 `{ "statusCode": 409, "message": "Username already exists", "error": "Conflict" }` |
| 1.5 | [unhappy path] | `json -X POST $API/user -d '{"username":" alice "}'` | 409 (duplicate after trimming) |
| 1.6 | [unhappy path] | `json -X POST $API/user -d '{}'` | 400, message lists `username should not be empty` and `username must be a string` |
| 1.7 | [unhappy path] | `json -X POST $API/user -d '{"username":"   "}'` | 400 `["username should not be empty"]` |
| 1.8 | [unhappy path] | `json -X POST $API/user -d '{"username":123}'` | 400 (`username must be a string`) |
| 1.9 | [edge case] | `json -X POST $API/user -d "{\"username\":\"$(printf 'x%.0s' {1..64})\"}"` | 201 (64 characters is the maximum) |
| 1.10 | [unhappy path] | Same with `{1..65}` | 400 `username must be shorter than or equal to 64 characters` |
| 1.11 | [unhappy path] | `json -X POST $API/user -d '{"username":"dan","password":"short"}'` | 400 `password must be longer than or equal to 8 characters` |
| 1.12 | [unhappy path] | `json -X POST $API/user -d '{"username":"dan","password":null}'` | 400 (null is not an absent password) |
| 1.13 | [edge case] | `json -X POST $API/user -d "{\"username\":\"erin\",\"password\":\"$(printf 'é%.0s' {1..36})\"}"` | 201 (36 x "é" = 72 UTF-8 bytes, the bcrypt limit) |
| 1.14 | [edge case] | Same with 36 x "é" plus one "a" (73 bytes), username `frank` | 400 `["password must be at most 72 UTF-8 bytes"]`, no row created |
| 1.15 | [unhappy path] | `json -X POST $API/user -d '{"username":"gina","role":"ADMIN"}'` | 400 `["property role should not exist"]` (nobody can self-register as admin) |

## 2. POST /auth/login - [Extension]

| # | Label | Command | Expected |
|---|---|---|---|
| 2.1 | [happy path] | `json -X POST $API/auth/login -d '{"username":"admin","password":"admin12345"}'` | 200 `{ "token": "<jwt>", "user": { "id": "<uuid>", "username": "admin", "role": "ADMIN" } }` |
| 2.2 | [happy path] | `json -X POST $API/auth/login -d '{"username":"bob","password":"correct-horse-battery"}'` | 200, `user.role` is `USER` |
| 2.3 | [unhappy path] | `json -X POST $API/auth/login -d '{"username":"admin","password":"wrong-password"}'` | 401 `{ "statusCode": 401, "message": "Invalid username or password", "error": "Unauthorized" }` |
| 2.4 | [unhappy path] | `json -X POST $API/auth/login -d '{"username":"ghost","password":"whatever1"}'` | 401 with the identical body (does not reveal which usernames exist) |
| 2.5 | [unhappy path] | `json -X POST $API/auth/login -d '{"username":"alice","password":"anything1"}'` | 401 identical body (alice registered without a password) |
| 2.6 | [unhappy path] | `json -X POST $API/auth/login -d '{"username":"admin"}'` | 400 `["password should not be empty","password must be a string"]` |
| 2.7 | [unhappy path] | `json -X POST $API/auth/login -d '{"password":"admin12345"}'` | 400 (username errors) |
| 2.8 | [unhappy path] | `json -X POST $API/auth/login -d '{"username":"admin","password":""}'` | 400 |
| 2.9 | [unhappy path] | `json -X POST $API/auth/login -d '{"username":"admin","password":"admin12345","remember":true}'` | 400 `["property remember should not exist"]` |
| 2.10 | [edge case] | `json -X POST $API/auth/login -d '{"username":" admin ","password":"admin12345"}'` | 200 (username trimmed, as on POST /user) |
| 2.11 | [edge case] | `json -X POST $API/auth/login -d "{\"username\":\"erin\",\"password\":\"$(printf 'é%.0s' {1..36})a\"}"` | 401 (73 UTF-8 bytes refused before bcrypt compares, avoiding silent truncation) |

Save tokens for the next sections:

```bash
ADMIN_TOKEN=$(curl -s -H 'Content-Type: application/json' -X POST $API/auth/login -d '{"username":"admin","password":"admin12345"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
USER_TOKEN=$(curl -s -H 'Content-Type: application/json' -X POST $API/user -d '{"username":"henry"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
```

## 3. GET /auth/me - [Extension] token handling

| # | Label | Command | Expected |
|---|---|---|---|
| 3.1 | [happy path] | `curl -s $API/auth/me -H "Authorization: Bearer $ADMIN_TOKEN"` | 200 `{ "id": "<uuid>", "username": "admin", "role": "ADMIN" }` |
| 3.2 | [happy path] | `curl -s $API/auth/me -H "Authorization: $USER_TOKEN"` (raw token, no scheme) | 200, `role` is `USER` |
| 3.3 | [edge case] | `curl -s $API/auth/me -H "Authorization: bearer $USER_TOKEN"` | 200 (scheme is case-insensitive) |
| 3.4 | [unhappy path] | `curl -s $API/auth/me` | 401 `{ "statusCode": 401, "message": "Unauthorized", "error": "Unauthorized" }` |
| 3.5 | [unhappy path] | `curl -s $API/auth/me -H "Authorization: Basic $USER_TOKEN"` | 401 (other schemes are rejected even with a valid JWT) |
| 3.6 | [unhappy path] | `curl -s $API/auth/me -H "Authorization: Bearer "` | 401 |
| 3.7 | [unhappy path] | `curl -s $API/auth/me -H "Authorization: Bearer not-a-jwt"` | 401 |
| 3.8 | [unhappy path] | Tampered: change one character in the middle segment of `$USER_TOKEN` and send it as Bearer | 401 (signature no longer matches) |
| 3.9 | [unhappy path] | Wrong algorithm: `node -e "console.log(require('jsonwebtoken').sign({sub:'x'}, process.env.JWT_SECRET, {algorithm:'HS512'}))"` (run in backend/ after `set -a; . ./.env`), send as Bearer | 401 (verification is pinned to HS256) |
| 3.10 | [unhappy path] | alg none: `H=$(printf '{"alg":"none"}' \| base64 \| tr '+/' '-_' \| tr -d '=\n'); P=$(printf '{"sub":"x"}' \| base64 \| tr '+/' '-_' \| tr -d '=\n'); curl -s $API/auth/me -H "Authorization: Bearer $H.$P."` | 401 |
| 3.11 | [edge case] | Expired: set `JWT_EXPIRES_IN=5s` in .env, restart, log in, wait 6 seconds, call 3.1 with that token | 401 (restore `JWT_EXPIRES_IN=24h` afterwards) |
| 3.12 | [edge case] | Deleted user: register `temp`, keep its token, run `docker compose exec db psql -U wallet -d wallet -c "DELETE FROM users WHERE username='temp';"` (or local `psql postgresql://wallet:wallet@localhost:5432/wallet -c "DELETE FROM users WHERE username='temp';"`), then call /auth/me with the token | 401, never 500 |

## 4. JWT issuance and verification

| # | Label | Check | Expected |
|---|---|---|---|
| 4.1 | [happy path] | Decode `$ADMIN_TOKEN`: `node -pe "JSON.parse(Buffer.from(process.argv[1].split('.')[0],'base64url'))" $ADMIN_TOKEN` and the same with `[1]` | header `{ "alg": "HS256", "typ": "JWT" }`; payload has `sub` (user id), `username`, `role`, `iat`, `exp` |
| 4.2 | [happy path] | `exp - iat` in the payload | 86400 with `JWT_EXPIRES_IN=24h` |
| 4.3 | [edge case] | Set `JWT_EXPIRES_IN=3600` (bare number), restart, log in, decode | `exp - iat` is 3600 (seconds, not milliseconds) |
| 4.4 | [happy path] | The token from POST /user (1.1) works on GET /auth/me | 200 with the new user's id |
| 4.5 | [unhappy path] | Start the API with a 31-character `JWT_SECRET` | startup fails with `JWT_SECRET must be at least 32 characters` |

## 5. Role guard - JwtAuthGuard + RolesGuard with @Roles('ADMIN')

Phase 2 ships the guard stack; the real admin routes (GET /admin/transactions, GET /admin/analytics/summary) arrive in Phase 4. Until then the guard is verified by the automated probe route in `backend/test/roles-guard.int.spec.ts`, and by hand with the role check that GET /auth/me exposes:

| # | Label | Check | Expected |
|---|---|---|---|
| 5.1 | [happy path] | `npm run test:integration -- roles-guard` - ADMIN token on the probe route | 200 `{ "ok": true }` |
| 5.2 | [unhappy path] | Same suite - USER token | 403 `{ "statusCode": 403, "message": "Forbidden resource", "error": "Forbidden" }` |
| 5.3 | [unhappy path] | Same suite - no token | 401 (authentication runs before the role check) |
| 5.4 | [edge case] | Same suite - promote then demote a user in the DB while keeping its token | 200 then 403 (role is read from the users row on every request) |
| 5.5 | [happy path] | Manual: 3.1 shows `role: ADMIN` for the admin and 3.2 shows `role: USER` for henry | Roles come from the DB and match the seed |
| 5.6 | [unhappy path] | Phase 4 follow-up: `curl -s $API/admin/transactions -H "Authorization: Bearer $USER_TOKEN"` | 403 once the admin endpoints exist |

## 6. Automated tests

```bash
cd backend
npm run build && npm run lint
npm test                    # unit tests: 12 suites, 80 tests
npm run test:integration    # real PostgreSQL: 3 suites, 43 tests
```

`npm run test:integration` creates a throwaway database `wallet_it_<timestamp>_<random>` on the server in `TEST_DATABASE_ADMIN_URL` (default `postgresql://wallet:wallet@localhost:5432/postgres`, the Docker Compose service), applies `0001_init` with `prisma migrate deploy`, runs the admin seed, and drops the database afterwards.

### 6.1 Integration tests (real PostgreSQL)

**backend/test/user-registration.int.spec.ts - POST /user**
- registers a username-only user and returns 201 { token } [happy path]
- registers a user with a password stored only as a bcrypt hash [happy path]
- trims surrounding whitespace from the username [edge case]
- rejects a duplicate username with 409, including after trimming [unhappy path]
- resolves two concurrent registrations of one username as one 201 and one 409 [edge case]
- rejects a missing username with 400 [unhappy path]
- rejects an empty username with 400 [unhappy path]
- rejects a whitespace-only username with 400 [unhappy path]
- rejects a non-string username with 400 [unhappy path]
- rejects a 65-character username with 400 [unhappy path]
- accepts a 64-character username [edge case]
- accepts a 72-byte UTF-8 password and rejects a 73-byte one with 400 [edge case]
- rejects a short or null password with 400 [unhappy path]
- rejects an unknown extra field with 400 [unhappy path]

**backend/test/auth.int.spec.ts - POST /auth/login**
- logs in the seeded admin and returns 200 { token, user } with role ADMIN [happy path]
- logs in a user registered with a password and returns role USER [happy path]
- rejects a wrong password with 401 [unhappy path]
- rejects an unknown user with the same 401 body [unhappy path]
- rejects a user registered without a password with 401 [unhappy path]
- rejects a password over 72 bytes whose first 72 bytes match with 401 [edge case]
- rejects a missing password / a missing username / an empty body / an empty password / an unknown extra field with 400 [unhappy path] (5 tests)

**backend/test/auth.int.spec.ts - GET /auth/me**
- returns 200 { id, username, role } for Authorization: Bearer <token> [happy path]
- returns 200 for a raw scheme-less Authorization: <token> [happy path]
- accepts a lowercase bearer scheme [edge case]
- rejects a missing header / Basic with a valid JWT / Token with a valid JWT / an empty Bearer / a malformed token with 401 [unhappy path] (5 tests)
- rejects a tampered token (role changed, signature kept) with 401 [unhappy path]
- rejects tokens signed with HS512 or alg none [unhappy path]
- rejects an expired token with 401 [edge case]
- rejects a token signed with a different secret [unhappy path]
- rejects a valid token whose user was deleted with 401, never 500 [edge case]
- rejects a validly signed token whose sub is not a UUID with 401 [edge case]

**backend/test/roles-guard.int.spec.ts - JwtAuthGuard + RolesGuard with @Roles(ADMIN)**
- allows the seeded ADMIN with 200 [happy path]
- rejects a USER with 403 [unhappy path]
- rejects an unauthenticated request with 401 before the role check [unhappy path]
- reads the role from the database row, so promotion and demotion apply to existing tokens [edge case]

### 6.2 Unit tests added in Phase 2 (pure logic)

- `src/domain/policies/user-credentials.policy.spec.ts` (6): username trimming and 64-character limit, password 8-character minimum and 72-byte UTF-8 maximum.
- `src/infrastructure/security/jwt-extractor.spec.ts` (6): Bearer, raw JWT, case-insensitive scheme, Basic/Token rejected, missing/empty/scheme-only header, non-JWT raw value.
- `src/infrastructure/security/jwt-options.spec.ts` (4): HS256 header, `JWT_EXPIRES_IN` seconds handling, HS512 rejected.
- `src/presentation/guards/roles.guard.spec.ts` (4): ADMIN allowed, USER 403, no user 401, handler without @Roles open.
- `src/presentation/filters/domain-exception.filter.spec.ts` (3): 409, 401, 400 mapping and 500 for unmapped errors without leaking the message.
- `src/presentation/dto/auth-dtos.spec.ts` (6): RegisterUserDto and LoginDto validation rules.
