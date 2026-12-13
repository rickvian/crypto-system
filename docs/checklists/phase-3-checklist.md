# Phase 3 Manual Verification Checklist - Wallet operations

Step-by-step checks Erick can run by hand against a local API, plus the list of automated tests that cover the same behaviour. Every item carries a `[happy path]`, `[unhappy path]`, or `[edge case]` label (docs/guidelines/testing.md).

## 0. Setup

```bash
cd backend
cp .env.example .env                     # plain-text practice values: admin / admin12345
docker compose up -d db                  # PostgreSQL 16 on localhost:5432
npm ci
npx prisma migrate deploy && npx prisma db seed
npm run start:dev                        # http://localhost:3000, Swagger UI at /api/docs
```

In a second terminal:

```bash
export API=http://localhost:3000
json() { curl -s -w '  HTTP %{http_code}\n' -H 'Content-Type: application/json' "$@"; }
token() { curl -s -H 'Content-Type: application/json' -X POST $API/user -d "{\"username\":\"$1\"}" | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'; }
ALICE=$(token alice3); BOB=$(token bob3)
psql_wallet() { psql postgresql://wallet:wallet@localhost:5432/wallet -c "$1"; }   # or: docker compose exec db psql -U wallet -d wallet -c "$1"
```

Error bodies always use the NestJS shape `{ statusCode, message, error }` (key order may differ).

## 1. GET /balance

| # | Label | Command | Expected |
|---|---|---|---|
| 1.1 | [happy path] | `json $API/balance -H "Authorization: Bearer $ALICE"` | 200 `{ "balance": 0 }` (a JSON number) |
| 1.2 | [happy path] | `json $API/balance -H "Authorization: $ALICE"` (raw token, no scheme) | 200 `{ "balance": 0 }` |
| 1.3 | [unhappy path] | `json $API/balance` | 401 `{ "statusCode": 401, "message": "Unauthorized", "error": "Unauthorized" }` |
| 1.4 | [unhappy path] | `json $API/balance -H "Authorization: Bearer not-a-jwt"` | 401 |
| 1.5 | [unhappy path] | `json $API/balance -H "Authorization: Basic $ALICE"` | 401 |
| 1.6 | [edge case] | Register `temp3`, keep its token, `psql_wallet "DELETE FROM users WHERE username='temp3';"`, call 1.1 with that token | 401, never 500 |

## 2. POST /topup

| # | Label | Command | Expected |
|---|---|---|---|
| 2.1 | [happy path] | `json -X POST $API/topup -H "Authorization: Bearer $ALICE" -d '{"amount":100}'` | 204 with an empty body; 1.1 now shows `{ "balance": 100 }` |
| 2.2 | [happy path] | `json -X POST $API/topup -H "Authorization: Bearer $ALICE" -d '{"amount":0.12345678}'` | 204; balance 100.12345678 |
| 2.3 | [edge case] | Topup `0.1` then `0.2` on `$BOB`, then GET /balance | `{ "balance": 0.3 }` exactly (no float drift) |
| 2.4 | [edge case] | `-d '{"amount":0.00000001}'` | 204 (smallest unit) |
| 2.5 | [edge case] | `-d '{"amount":9999999.99999999}'` | 204 (largest allowed) |
| 2.6 | [unhappy path] | `-d '{"amount":10000000}'` | 400 `["amount must be less than 10000000"]` |
| 2.7 | [unhappy path] | `-d '{"amount":10000001}'` | 400 |
| 2.8 | [unhappy path] | `-d '{"amount":0}'` and `-d '{"amount":-1}'` | 400 `amount must be a positive number` |
| 2.9 | [unhappy path] | `-d '{"amount":1.123456789}'` | 400 `["amount must have at most 8 decimal places"]` |
| 2.10 | [edge case] | `-d '{"amount":1e-9}'` | 400 (decimal places counted on the exact value, exponent notation included) |
| 2.11 | [unhappy path] | `-d '{"amount":"100"}'`, `-d '{"amount":true}'`, `-d '{"amount":null}'`, `-d '{}'` | 400 each (`amount must be a number ...`) |
| 2.12 | [unhappy path] | `-d '{"amount":5,"currency":"BTC"}'` | 400 `["property currency should not exist"]` |
| 2.13 | [unhappy path] | 2.1 without the Authorization header | 401 |
| 2.14 | [happy path] | `psql_wallet "SELECT type, from_user_id, amount FROM transactions ORDER BY created_at DESC LIMIT 3;"` | One TOPUP row per successful topup, `from_user_id` empty; rejected topups wrote nothing |

## 3. POST /transfer

Give alice exactly 100 first: `psql_wallet "UPDATE users SET balance = 100 WHERE username='alice3';"`.

| # | Label | Command | Expected |
|---|---|---|---|
| 3.1 | [happy path] | `json -X POST $API/transfer -H "Authorization: Bearer $ALICE" -d '{"to_username":"bob3","amount":30}'` | 204 empty body; alice 70, bob +30; one TRANSFER row from alice to bob |
| 3.2 | [edge case] | `-d '{"to_username":"bob3","amount":0.00000001}'` | 204; alice 69.99999999 exactly |
| 3.3 | [edge case] | `-d '{"to_username":" bob3 ","amount":1}'` | 204 (to_username trimmed like POST /user) |
| 3.4 | [edge case] | Transfer alice's full remaining balance (68.99999999) | 204; alice `{ "balance": 0 }` |
| 3.5 | [unhappy path] | `-d '{"to_username":"bob3","amount":1}'` from the drained alice | 400 `{ "statusCode": 400, "message": "Insufficient balance", "error": "Bad Request" }`; balances and ledger unchanged |
| 3.6 | [unhappy path] | `-d '{"to_username":"ghost","amount":1}'` | 404 `{ "statusCode": 404, "message": "Destination user not found", "error": "Not Found" }` |
| 3.7 | [unhappy path] | `-d '{"to_username":"alice3","amount":1}'` with `$ALICE` | 400 `"Cannot transfer to yourself"` |
| 3.8 | [edge case] | `-d '{"to_username":"ghost","amount":1}'` from the drained alice | 404 (recipient is checked before the balance) |
| 3.9 | [edge case] | `-d '{"to_username":"ghost","amount":-1}'` | 400 (body validation runs before the recipient lookup) |
| 3.10 | [unhappy path] | amount `0`, `-5`, `0.123456789`, `1e-9`, `"5"`, `false`, `null`, missing | 400 each, nothing changes |
| 3.11 | [unhappy path] | `-d '{"amount":1}'`, `-d '{"to_username":"   ","amount":1}'`, `-d '{"to_username":42,"amount":1}'` | 400 each |
| 3.12 | [unhappy path] | `-d '{"to_username":"bob3","amount":1,"memo":"hi"}'` | 400 `["property memo should not exist"]` |
| 3.13 | [unhappy path] | 3.1 without the Authorization header, or with `Basic` | 401 |
| 3.14 | [edge case] | `psql_wallet "UPDATE users SET balance = -0.00000001 WHERE username='bob3';"` | ERROR: violates check constraint `users_balance_non_negative_check` |

## 4. Concurrency (balance never below 0)

| # | Label | Command | Expected |
|---|---|---|---|
| 4.1 | [edge case] | Set alice to 100 (`psql_wallet "UPDATE users SET balance = 100 WHERE username='alice3';"`), then `for i in $(seq 20); do curl -s -o /dev/null -w '%{http_code}\n' -X POST $API/transfer -H "Authorization: Bearer $ALICE" -H 'Content-Type: application/json' -d '{"to_username":"bob3","amount":10}' & done; wait` | Exactly ten 204 and ten 400; alice 0; never negative |
| 4.2 | [edge case] | Run A -> B and B -> A loops in parallel (same loop with tokens and usernames swapped) | All requests finish (no deadlock error or 500); alice + bob total unchanged |
| 4.3 | [edge case] | `npm run test:integration -- wallet-concurrency` | 4 tests pass (see 5.1) |

## 5. Automated tests

```bash
cd backend
npm run build && npm run lint
npm test                    # unit tests: 16 suites, 153 tests
npm run test:integration    # real PostgreSQL: 7 suites, 101 tests
```

### 5.1 Integration tests (real PostgreSQL)

**backend/test/wallet-balance.int.spec.ts - GET /balance (10)**
- returns 200 { balance: 0 } for a new user [happy path]
- reflects a topup and then a transfer as a JSON number [happy path]
- returns exact sums without float drift (0.1 + 0.2 = 0.3) [edge case]
- accepts a raw scheme-less token [happy path]
- rejects a missing header / a malformed token / a Basic scheme with 401 [unhappy path] (3 tests)
- rejects a token signed with another secret with 401 [unhappy path]
- rejects an expired token with 401 [edge case]
- rejects a valid token whose user was deleted with 401, never 500 [edge case]

**backend/test/wallet-topup.int.spec.ts - POST /topup (18)**
- credits an integer amount, returns 204 with no body, and writes a TOPUP row [happy path]
- credits an 8-decimal amount exactly [happy path]
- accepts the smallest unit 0.00000001 / the largest allowed 9999999.99999999 [edge case] (2 tests)
- rejects 0, -1, 10000000, 10000001, 9 decimal places, 1e-9, a numeric string, a boolean, null, a missing amount, an unknown property with 400 and changes nothing [unhappy path] (11 tests)
- rejects a non-JSON-object body with 400 [unhappy path]
- rejects a missing or invalid token with 401 [unhappy path]
- returns 400 instead of a database overflow when DECIMAL(24,8) would be exceeded [edge case]

**backend/test/wallet-transfer.int.spec.ts - POST /transfer (26)**
- debits the sender, credits the recipient, writes a TRANSFER row, and returns 204 [happy path]
- drains the full balance to exactly 0 [edge case]
- moves 8-decimal fractions without float drift [edge case]
- trims surrounding whitespace from to_username [edge case]
- rejects an insufficient balance with 400 and changes nothing [unhappy path]
- rejects a transfer from a zero balance with 400 [unhappy path]
- rejects an unknown recipient with 404 [unhappy path]
- rejects a self-transfer with 400 [unhappy path]
- checks the recipient before the balance: unknown recipient with no funds is 404 [edge case]
- rejects amount 0, a negative amount, 9 decimal places, 1e-9, a string / boolean / null / missing amount, a missing / blank / non-string to_username, an unknown property with 400 and changes nothing [unhappy path] (12 tests)
- validates the body before looking up the recipient (400 before 404) [edge case]
- rejects a missing or invalid token with 401 [unhappy path]
- rejects a token whose sender was deleted with 401 [edge case]
- allows a transfer above the topup limit when the balance covers it [edge case]
- keeps CHECK (balance >= 0) as the last line of defense against direct SQL [edge case]

**backend/test/wallet-concurrency.int.spec.ts - races over real HTTP connections (4)**
- lets only the affordable subset of 20 parallel double-spend transfers succeed [edge case] (balance 100, 20 x 10: ten 204, ten 400, sender 0, ledger sum 100)
- conserves the total when fractional parallel transfers exceed the balance [edge case] (25 x 7.5 from 100: thirteen 204, twelve 400, 2.5 + 97.5 = 100, ledger matches)
- completes opposite-direction transfers (A -> B and B -> A) in parallel without deadlock [edge case]
- keeps concurrent topups and transfers on one wallet atomic and exact [edge case] (50 + 10 x 10.00000001 - 10 x 5 = 100.0000001)

Removing `FOR UPDATE` from `PrismaWalletRepository.lockWallets` makes 3 of these 4 tests fail (checked by hand during Phase 3), so the suite does detect a missing lock.

### 5.2 Unit tests added in Phase 3 (pure logic and use cases)

- `src/domain/value-objects/money.spec.ts` (6): exact 10^-8 units, 0.1 + 0.2 = 0.3, exponent expansion (1e-8, 1e21), decimal place counting, rejected inputs, DECIMAL(24,8) maximum.
- `src/domain/policies/amount.policy.spec.ts` (25): topup boundaries and every rejected value, transfer amounts above the topup limit, sufficient-balance and balance-capacity checks.
- `src/application/use-cases/wallet.use-cases.spec.ts` (16): GetBalance, Topup, and Transfer against an in-memory WalletRepository with rollback semantics (ascending lock order, exact drain, error order, rollback on failure, deleted rows).
- `src/presentation/dto/wallet-dtos.spec.ts` (24): TopupDto and TransferDto validation, including exponent notation, NaN, and Infinity.
- `src/presentation/filters/domain-exception.filter.spec.ts` (+2): 404 for RecipientNotFoundError, 400 for insufficient balance, self-transfer, and invalid amount.
