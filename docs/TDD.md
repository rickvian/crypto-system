---
title: "Technical Design Document - Insignia Crypto Wallet and Admin Dashboard"
owner: "Erick (Rickvian Aldi)"
prd_link: "/workspace/coach/insignia-assignment/Tech-Test-FS-Insignia.pdf"
epic_link: ""
approvers: []
status: draft
approved_on: null
---

# Technical Design Document
Mode: New Project Design (greenfield). MVP scope only; extras are listed under Out of scope.

## 1. Introduction
### 1.1 Overview
The Insignia full-stack take-home ("Tech Test_FS_OKTOBER 2024", max 7 days) asks for a crypto wallet REST API (Node.js, NestJS, PostgreSQL, Prisma) exposing the six endpoints in the Insignia Stoplight spec, and a React.js admin dashboard (Ant Design, Axios, and a charting library such as Chart.js or D3.js) with username and password login, a paginated, searchable, filterable transaction list, and charts. Wallet balances must never drop below 0.

### 1.3 Problem description
Insignia wants to see a working crypto wallet backend that follows their API documentation exactly, plus an admin dashboard that lets staff review user transactions and see transaction charts. The wallet must stay correct: balances can never go negative, including when many transfers happen at the same time.

### 1.4 Background
This is a greenfield project, so there is no existing system to change. The backend must match the Stoplight contract for paths, status codes, and payload shapes. The dashboard brief and the backend spec differ in three places, and each gap is closed with an additive change so the six Stoplight endpoints stay unchanged:

| Spec gap | Additive resolution |
|---|---|
| Dashboard login uses username and password; POST /user takes only a username | POST /user accepts an optional password; add POST /auth/login (and GET /auth/me so the dashboard can restore its session after a reload). POST /user and POST /auth/login return a signed JWT |
| The dashboard is for admins; the backend spec has no roles | Add a role (USER or ADMIN) to users; the admin is created by a seed script; admin endpoints return 403 for non-admins |
| The dashboard needs a paginated, searchable list; the spec has no list endpoint | Add GET /admin/transactions, plus GET /admin/analytics/summary for chart data |

### 1.5 Functional requirements
**Backend (Stoplight spec)**

1. **FR-1 Register user:** POST /user registers a user by username. Usernames are unique. Success returns 201 with { token }. Duplicate username returns 409, invalid input returns 400.
2. **FR-2 Read balance:** GET /balance returns the caller's current balance as 200 { balance }, based on the token. A new user starts at 0.
3. **FR-3 Top up:** POST /topup adds funds to the caller's wallet. Only 0 < amount < 10000000 is allowed. Success returns 204. Invalid amounts return 400.
4. **FR-4 Transfer:** POST /transfer moves amount from the caller to the user named by to_username. Success returns 204. Insufficient balance returns 400, unknown destination returns 404.
5. **FR-5 Balance floor:** a wallet balance is always >= 0, including under concurrent transfers.
6. **FR-6 Top transactions per user:** GET /top_transactions_per_user returns the caller's top 10 transfers by absolute value, including credits (transfers to the caller) and debits (transfers from the caller). Debits are negative. Topups are excluded because Stoplight defines credits and debits as transfers. A user with no transfers gets 200 with [].
7. **FR-7 Top transacting users:** GET /top_users returns the top 10 users ranked by total outbound transfer (debit) value, as [{ username, transacted_value }]. Users with no outbound transfers appear with transacted_value 0 (as in the Stoplight example user890), and the seeded admin is excluded.
8. **FR-8 Token auth:** every protected endpoint reads the user token from the Authorization header. A missing, invalid, or expired token, or a token whose user no longer exists, returns 401.

**Frontend (admin dashboard)**

9. **FR-9 Login:** an admin logs in with username and password. Wrong credentials show an error, and empty fields are validated before submit.
10. **FR-10 Transaction list:** a page shows a paginated list of user transactions fetched from the backend API.
11. **FR-11 Search and filter:** the transaction list supports a search option and a filter option.
12. **FR-12 Charts:** the dashboard shows visual representations of transaction data using charts.
13. **FR-13 Backend integration:** the frontend calls the backend API from the backend part through Axios.
14. **FR-14 Access control for the dashboard:** only logged-in admins can open the dashboard pages. Logged-out visitors are sent to the login page.

**Spec-gap extensions and deliverables**

15. **FR-15 Additive extensions:** password login, admin role, and the paginated/searchable transaction list are added without changing the six Stoplight endpoints.
16. **FR-16 Documentation and source control:** detailed README, this TDD, OpenAPI contract with Swagger UI, and source code in a Git remote with frequent commits.

### 1.6 Success metrics
| Metric | Baseline | Target | Measurement method | Review window |
|---|---|---|---|---|
| Stoplight endpoints matching the spec | 0 of 6 | 6 of 6 (paths, status codes, shapes) | Manual check plus integration tests against openapi.yaml | Before submission |
| Negative balances | N/A | 0 | Parallel double-spend integration test and CHECK (balance >= 0) | Each test run |
| Dashboard features working | 0 of 4 | 4 of 4 (login, pagination, search and filter, charts) | Frontend tests plus manual walkthrough | Before submission |
| Automated tests passing | 0 | 100% of written tests | Jest and Vitest runs with coverage report | Each test run |

## 2. Non-functional Requirements
### 2.1 Availability
- The MVP runs locally with Docker Compose. A live URL on Railway is an optional plus point, with no formal uptime target.

### 2.2 Latency
- Wallet reads and writes respond in under 500 ms at p95 on the small demo dataset, helped by the indexes in 7.1.2.1.

### 2.3 Scalability
- Sized for demo and review traffic (tens of concurrent requests). Transfers on the same wallet run one at a time through row locks, which is acceptable at this scale.

### 2.4 Security
- Access tokens are signed JWTs with an expiry, passwords are stored only as bcrypt hashes, every input is validated, and admin endpoints require role ADMIN.

### 2.6 Reliability
- Each topup or transfer is atomic: balance changes and the ledger row commit together or roll back together, and the database rejects any negative balance.

## 3. Terminology
| Term | Description |
|---|---|
| Wallet | A user's balance. Each user has exactly one wallet, stored as users.balance. |
| Ledger | The transactions table, which records every topup and transfer. |
| Topup | A credit that adds funds to one user's wallet. |
| Transfer | A movement of funds from one user to another user. |
| Token | The signed JWT returned by POST /user or POST /auth/login, sent in the Authorization header. |
| JWT | JSON Web Token (RFC 7519): a signed, self-contained token with standard claims (sub, iat, exp) plus username and role. |
| Stoplight spec | The Insignia backend API documentation that defines the six required endpoints. |
| [Extension] | A marker in openapi.yaml for an endpoint or field added to close a spec gap. |

## 4. Scope and exclusions
### In scope
- The six Stoplight endpoints: POST /user, GET /balance, POST /topup, POST /transfer, GET /top_transactions_per_user, GET /top_users.
- Additive extensions: optional password on POST /user, POST /auth/login, GET /auth/me, GET /admin/transactions, GET /admin/analytics/summary, and the admin role.
- NestJS backend in clean architecture layers, PostgreSQL through Prisma.
- JWT authentication with @nestjs/jwt and passport-jwt (JwtAuthGuard), plus role-based access with RolesGuard and @Roles('ADMIN').
- React + Vite + TypeScript dashboard with Ant Design, Axios, and MUI X Charts.
- openapi.yaml with Swagger UI at /api/docs.
- README, this TDD, and the architecture brief.
- Backend unit and integration tests and frontend tests, covering happy and unhappy paths.
- Docker Compose for local runs, and a live deployment on Railway and Vercel if the account plan allows it.

### Out of scope
Deferred to post-MVP: real blockchain, payments, withdrawals, and reversals; refresh tokens and server-side JWT revocation (a denylist); idempotency keys; rate limiting; monitoring, metrics, and alerting; archival; user management screens; multi-region setup; internationalization.

## 5. Assumptions
- Reviewers follow the README and have Docker or a local PostgreSQL available.
- One wallet per user, so the balance lives on the users row.
- Amounts have up to 8 decimal places (crypto-style precision), stored as DECIMAL(24,8). Stoplight types amounts as plain numbers and gives integer examples only.
- Topups are not part of GET /top_transactions_per_user: Stoplight defines credits as transfers to the user and debits as transfers from the user.
- GET /top_users lists every USER-role account ranked by outbound transfer value, including users with 0 (the Stoplight example lists user890 with transacted_value 0). The seeded admin is excluded because it is an operator account.
- A self-transfer is rejected with 400.
- The seeded admin account is the only admin for the MVP.
- The Stoplight spec leaves the Authorization format open ("User token"). The primary format is Authorization: Bearer <token> (RFC 6750). A raw JWT with no scheme prefix is accepted as a compatibility fallback for automated clients; any other scheme (for example Basic) is rejected with 401.

## 6. Additional resources
- Assignment PDF: /workspace/coach/insignia-assignment/Tech-Test-FS-Insignia.pdf
- Stoplight spec: https://insignia.stoplight.io/docs/insignia-offline-assignment-test/22d24e537a04f-insignia-offline-assignment (saved in /workspace/coach/insignia-assignment/backend-assignment-article.md)
- OpenAPI contract: [openapi.yaml](./openapi.yaml)
- Diagrams: [diagrams/index.mdx](./diagrams/index.mdx)
- TDD template: rickvian/software-engineers-runbook, templates/technical-design-document.md

## 7. Proposed design
| Decision | Chosen approach | Rationale | Trade-offs / consequences |
|---|---|---|---|
| Backend structure | NestJS clean architecture in four folders: Presentation (controllers, DTOs, guards, filters), Application (use cases, application ports), Domain (entities, value objects, policies, repository ports, errors), Infrastructure (Prisma repositories, bcrypt, JWT signing with @nestjs/jwt) | Clean architecture is a BIG plus in the assignment; use cases are unit-tested with mocked ports | A few more files than controller plus service |
| Domain invariants | The Wallet entity enforces balance >= 0 and the DECIMAL(24,8) capacity in credit() and debit(), using exact Money units and the amount policy; use cases only orchestrate (load and lock, call entity methods, persist, transaction boundary) | Business rules live in one framework-free place that is unit-tested without a database | Rules are checked in code and again by the database CHECK constraints |
| Money | DECIMAL(24,8) (16 integer digits, 8 decimals), mapped to JSON numbers by one mapper | Exact arithmetic with no float drift, and crypto-style precision for a crypto wallet | Inputs with more than 8 decimals are rejected with 400 |
| Balance safety | One DB transaction per topup or transfer; transfers lock both user rows with SELECT ... FOR UPDATE ORDER BY id; CHECK (balance >= 0) | Prevents overdraft and double spend, and avoids deadlock between opposite transfers | Transfers touching the same wallet run one at a time |
| Auth tokens | JWT signed with HS256 through @nestjs/jwt, claims sub, username, role, iat, exp; expiry set by JWT_EXPIRES_IN (default 24h); verification pinned to algorithms ['HS256'] | Industry-standard stateless token; verified by signature without a token table | Immediate revocation before expiry needs a denylist (post-MVP); JWT_SECRET must be kept secret |
| Spec gaps | Additive extensions listed in 1.4 | Keeps the six Stoplight endpoints unchanged | Four extra endpoints to document and test |
| Frontend | React + Vite + TypeScript, Ant Design, Axios, React Router, MUI X Charts (`@mui/x-charts`) | The brief asks for a charting library (e.g., Chart.js or D3.js), so MUI X Charts is allowed. It offers a React-first declarative API and renders SVG, which is easy to assert in React Testing Library. Ant Design chosen because the PDF names no UI library | MUI X Charts needs the `@mui/material`, `@emotion/react`, and `@emotion/styled` peer dependencies, which add a second styling engine next to antd; mitigated by importing only the chart components and using antd for every UI component. Local component state plus one AuthContext is enough |
| Deployment | Docker Compose locally; Railway for API and Postgres; Vercel or Railway for the dashboard | Live URL is a plus point; Compose is the fallback | Railway needs an active plan before a project can be created |

### 7.1 Core entities and data model
Two tables: users (with the wallet balance and role) and transactions (the ledger). Tokens are stateless JWTs, so no token table is needed.

#### 7.1.1 Entity-Relationship Diagram
```mermaid
erDiagram
  users ||--o{ transactions : "sends (from_user_id)"
  users ||--o{ transactions : "receives (to_user_id)"

  users {
    uuid id PK
    varchar_64 username UK
    varchar_72 password_hash "nullable"
    user_role role "USER or ADMIN, default USER"
    decimal_24_8 balance "CHECK balance >= 0, default 0"
    timestamptz created_at
    timestamptz updated_at
  }

  transactions {
    uuid id PK
    transaction_type type "TOPUP or TRANSFER"
    decimal_24_8 amount "CHECK amount > 0"
    uuid from_user_id FK "nullable, null for TOPUP"
    uuid to_user_id FK
    timestamptz created_at
  }
```

#### 7.1.2 New data models
| Table | Columns and constraints |
|---|---|
| users | id UUID PK; username VARCHAR(64) UNIQUE, required and non-blank; password_hash VARCHAR(72) nullable (bcrypt, null when registered without a password); role USER or ADMIN (default USER); balance DECIMAL(24,8) default 0 with CHECK (balance >= 0); created_at, updated_at TIMESTAMPTZ |
| transactions | id UUID PK; type TOPUP or TRANSFER; amount DECIMAL(24,8) with CHECK (amount > 0); from_user_id UUID nullable (null for TOPUP); to_user_id UUID; created_at TIMESTAMPTZ |

CHECK constraints are written into the Prisma migration SQL by hand, because the Prisma schema cannot express them. A row-shape check keeps TOPUP rows without a sender and TRANSFER rows with a sender different from the recipient.

The same invariants are enforced in code by the domain layer before any write: `Wallet.debit()` throws InsufficientBalanceError instead of letting a balance go below 0, `Wallet.credit()` throws InvalidAmountError when a balance would exceed DECIMAL(24,8), and both reject amounts that are not greater than 0 with at most 8 decimals. The database constraints remain the last line of defense.

##### 7.1.2.1 Indexes
| Columns | Description | Sample query |
|---|---|---|
| users (username) UNIQUE | Username lookup and duplicate check | SELECT id FROM users WHERE username = $1; |
| transactions (from_user_id, amount DESC) | Top transactions per user, debit side (only TRANSFER rows have a sender); also top users aggregation | SELECT amount FROM transactions WHERE from_user_id = $1 ORDER BY amount DESC LIMIT 10; |
| transactions (to_user_id, type, amount DESC) | Top transactions per user, credit side, TRANSFER rows only | SELECT amount FROM transactions WHERE to_user_id = $1 AND type = 'TRANSFER' ORDER BY amount DESC LIMIT 10; |
| transactions (created_at DESC, id DESC) | Admin list with stable pagination and date filters | SELECT * FROM transactions ORDER BY created_at DESC, id DESC LIMIT 10 OFFSET 0; |

#### 7.1.3 Data ownership and storage
| Entity | System of record | Storage / table | Owner | Retention / archival |
|---|---|---|---|---|
| User and wallet, transaction | Wallet API | PostgreSQL users, transactions | Wallet API | Kept for the life of the demo |
| Dashboard session | Admin Dashboard | Browser localStorage (JWT) | Admin Dashboard | Cleared on Sign Out, on 401, or when the JWT expires |

### 7.2 API design
REST over HTTPS with JSON bodies. Protected endpoints read a JWT from the Authorization header with one custom passport-jwt jwtFromRequest extractor:

1. ExtractJwt.fromAuthHeaderAsBearerToken() runs first, so Authorization: Bearer <token> (RFC 6750) is the primary format.
2. Only when the header value has no scheme prefix (no space, a single token) is the whole value treated as a raw JWT. This fallback exists for automated Stoplight clients that send the token directly.
3. Any other scheme (for example Basic <token>), an empty header, or a missing header extracts nothing, and the request gets 401. Errors use the NestJS shape { statusCode, message, error }. Transfer error order: 401, 400 (validation), 404 (destination missing), 400 (self-transfer), 400 (insufficient balance).

#### 7.2.1 API inventory and contracts
| Operation | Method / protocol | Request | Success response | Error response | Auth / idempotency |
|---|---|---|---|---|---|
| Register user | POST /user (HTTPS) | { username, password? } | 201 { token } (signed JWT) | 400, 409 | Public; not idempotent (repeat gives 409) |
| Read balance | GET /balance | None | 200 { balance } | 401 | Token; read-only |
| Top up | POST /topup | { amount } | 204 | 400 Invalid topup amount, 401 | Token; not idempotent |
| Transfer | POST /transfer | { to_username, amount } | 204 | 400 Insufficient balance, 401, 404 Destination user not found | Token; not idempotent |
| Top transactions per user | GET /top_transactions_per_user | None | 200 [{ username, amount }] (max 10) | 401 | Token; read-only |
| Top transacting users | GET /top_users | None | 200 [{ username, transacted_value }] (max 10) | 401 | Token; read-only |
| [Extension] Admin login | POST /auth/login | { username, password } | 200 { token, user } (token is a signed JWT) | 400, 401 | Public |
| [Extension] Current user | GET /auth/me | None | 200 { id, username, role } | 401 | Token; read-only |
| [Extension] Paginated transactions | GET /admin/transactions | Query: page, limit, search, type, fromDate, toDate, sortBy, sortOrder | 200 { data[], meta { page, limit, total, totalPages } } | 400, 401, 403 | Token with role ADMIN; read-only |
| [Extension] Chart summary | GET /admin/analytics/summary | Query: days (default 30) | 200 { totals, dailyVolume[], typeBreakdown[] } | 400, 401, 403 | Token with role ADMIN; read-only |
| [Operations] Health check | GET /health | None | 200 { status, database } | 503 | Public; read-only |

Report semantics that Stoplight leaves open, documented in openapi.yaml:

- **top_transactions_per_user:** TRANSFER rows where the caller is sender or recipient (topups excluded), ordered by absolute amount DESC, then created_at DESC, then id DESC, limit 10. username is the counterparty. Debits are negative.
- **top_users:** users with role USER LEFT JOIN their outbound TRANSFER rows, transacted_value = COALESCE(SUM(amount), 0), ordered by transacted_value DESC, then username ASC, limit 10. Users with no outbound transfers appear with 0; topups, received transfers, and the seeded admin are excluded.
- **admin/analytics/summary:** dailyVolume returns one entry per UTC day in the requested window, oldest first; days with no transactions are zero-filled (topupVolume 0, transferVolume 0, count 0). Top users for the Overview chart come from GET /top_users, so the summary has no topUsers field.

#### 7.2.2 OpenAPI specification (YAML) file attachments
- [openapi.yaml](./openapi.yaml): OpenAPI 3.x contract. Stoplight endpoints are tagged "Spec" and additive endpoints are tagged "Extensions". Swagger UI is served by the backend at /api/docs.

### 7.3 Data flow
Every request is synchronous: client to NestJS controller, guard, use case, Prisma, PostgreSQL. Writes that change balances run inside one database transaction. There are no queues or background jobs.

#### 7.3.1 Key technical flows
**POST /transfer** (source: [diagrams/07-seq-transfer-row-lock.mmd](./diagrams/07-seq-transfer-row-lock.mmd))

```mermaid
sequenceDiagram
    actor Sender
    participant Guard as JwtAuthGuard
    participant Controller as WalletController
    participant UseCase as TransferUseCase
    participant DB as PostgreSQL
    Sender->>Controller: POST /transfer { to_username, amount }, Authorization
    Controller->>Guard: Verify JWT (HS256 only), expiry, and that sub user exists
    alt Missing, invalid, or expired JWT, non-Bearer scheme, or deleted user
        Guard-->>Sender: 401 Unauthorized
    else Valid token
        Controller->>Controller: Validate body
        alt Invalid amount
            Controller-->>Sender: 400 Bad Request
        else Valid body
            Controller->>UseCase: transfer(senderId, to_username, amount)
            UseCase->>DB: BEGIN
            UseCase->>DB: SELECT id FROM users WHERE username = to_username
            alt Recipient not found
                UseCase->>DB: ROLLBACK
                UseCase-->>Sender: 404 Destination user not found
            else Recipient is sender
                UseCase->>DB: ROLLBACK
                UseCase-->>Sender: 400 Bad Request (self-transfer)
            else Recipient found
                UseCase->>DB: SELECT id, balance FROM users WHERE id IN (sender, recipient) ORDER BY id FOR UPDATE
                alt Sender balance < amount
                    UseCase->>DB: ROLLBACK
                    UseCase-->>Sender: 400 Insufficient balance
                else Sufficient balance
                    UseCase->>DB: UPDATE users SET balance = balance - amount (sender)
                    UseCase->>DB: UPDATE users SET balance = balance + amount (recipient)
                    UseCase->>DB: INSERT transactions (TRANSFER, from sender, to recipient)
                    UseCase->>DB: COMMIT
                    UseCase-->>Controller: done
                    Controller-->>Sender: 204 No Content
                end
            end
        end
    end
```

Other flows: [POST /user](./diagrams/05-seq-registration.mmd) (insert user, sign a JWT for the new user), [POST /topup](./diagrams/06-seq-topup.mmd) (atomic balance increment plus ledger insert), and the [admin dashboard](./diagrams/08-seq-admin-analytics.mmd) (login, role check, chart summary, paginated transactions).

### 7.4 High-level design
The system has three deployable parts: the React dashboard, the NestJS API (which also serves Swagger UI), and PostgreSQL. A seed script creates the admin user.

#### 7.4.1 Component inventory
| Component | Type | Responsibility | Data owned | Scaling / availability notes |
|---|---|---|---|---|
| Admin Dashboard | Single-page app (React, Vite, Ant Design, MUI X Charts) | Login, transaction table, charts | JWT in browser localStorage | Static hosting on Vercel or Railway |
| Wallet API | Service (NestJS, Prisma) | Six Stoplight endpoints, extensions, Swagger UI | None (stateless) | One instance is enough for the MVP |
| PostgreSQL | Database | Users, balances, ledger | users, transactions | Local Docker Compose or Railway Postgres |
| Seed script | Script (Prisma seed) | Creates the admin user | None | Run after migrations |

#### 7.4.2 C4 architecture diagrams
##### 7.4.2.1 System context diagram
```mermaid
flowchart TD
    walletUser[Wallet user or API client] -->|Register, balance, topup, transfer, reports| system[Insignia Crypto Wallet System]
    admin[Administrator] -->|Log in, browse transactions, view charts| system
    reviewer[Reviewer] -->|Read API contract| swagger[Swagger UI at /api/docs]
    swagger --> system
```

##### 7.4.2.2 Container diagram
```mermaid
flowchart TD
    admin[Administrator browser] --> spa[Admin Dashboard<br/>React, Vite, Ant Design, MUI X Charts]
    client[Wallet user or API client] -->|HTTPS JSON, Authorization header| api[Wallet API<br/>NestJS, Prisma]
    spa -->|Axios over HTTPS, Authorization Bearer token| api
    api -->|Serves /api/docs| swagger[Swagger UI]
    api -->|SQL through Prisma| db[(PostgreSQL<br/>users, transactions)]
    seed[Seed script] --> db
```

Backend layers: [diagrams/03-clean-architecture-layers.mmd](./diagrams/03-clean-architecture-layers.mmd). Dependencies point inward: Presentation calls Application use cases, Application calls Domain entities, policies, and repository ports, and Infrastructure implements those ports with Prisma. Domain invariants live in entities, value objects, and policies; use cases only orchestrate.

### 7.5 Deep dive
#### 7.5.1 Business logic
- **Topup rule:** accept only 0 < amount < 10000000 with at most 8 decimals; otherwise 400 Invalid topup amount.
- **Transfer rule:** amount > 0 with at most 8 decimals; to_username is trimmed; recipient must exist; self-transfer returns 400; sender balance must be >= amount.
- **Balance capacity:** a topup or transfer credit that would push a balance past the DECIMAL(24,8) maximum (9999999999999999.99999999) returns 400 instead of a database overflow error.
- **Amount math:** amounts are parsed from the JSON number into an exact decimal string (shortest round-trip form, exponent notation expanded) and compared as integer units of 10^-8, so no floating point arithmetic touches a balance.
- **Top transactions per user:** for each TRANSFER row involving the caller, the signed amount is +amount when the caller is the recipient and -amount when the caller is the sender. Topups are excluded. Sort by absolute value DESC and keep 10.
- **Top users:** SELECT u.username, COALESCE(SUM(t.amount), 0) AS transacted_value FROM users u LEFT JOIN transactions t ON t.from_user_id = u.id AND t.type = 'TRANSFER' WHERE u.role = 'USER' GROUP BY u.id ORDER BY transacted_value DESC, u.username ASC LIMIT 10.
- **Daily volume:** generate_series over the requested UTC days LEFT JOIN the aggregated ledger, so empty days return zeros.

#### 7.5.3 Consistency and concurrency
- Each topup or transfer runs in one Prisma interactive transaction covering the balance updates and the ledger insert. Any error rolls back everything.
- A transfer locks both user rows with FOR UPDATE in ascending id order before reading balances. A concurrent transfer on the same row waits, then reads the committed balance.
- Locking in ascending id order means A to B and B to A take locks in the same order, so no deadlock occurs.
- Topup uses an atomic increment (balance = balance + amount).
- Inside the transaction, the use case calls `Wallet.debit()` and `Wallet.credit()` on the locked balances, so the domain entity rejects an overdraft before any write.
- CHECK (balance >= 0) is the last line of defense at the database level.
- Two concurrent registrations with one username are resolved by the UNIQUE constraint: one 201, one 409.

#### 7.5.4 Reliability and failure conditions
| Failure condition | Detection | User-visible behaviour | Recovery / retry | Owner |
|---|---|---|---|---|
| Missing, invalid, tampered, or expired JWT, or a non-Bearer scheme | JwtAuthGuard extractor, signature (HS256 only), or expiry check fails | 401 | Client logs in or registers again to get a new JWT | Wallet API |
| Valid JWT whose sub user no longer exists (for example after a database reset) | JwtStrategy.validate() finds no user row | 401 (never 500) | Client registers or logs in again | Wallet API |
| Invalid input | DTO validation | 400 | Client fixes the input | Wallet API |
| Duplicate username | Unique constraint violation | 409 | Client picks another username | Wallet API |
| Insufficient balance or self-transfer | Check inside the locked transaction | 400 | Client lowers the amount or picks another recipient | Wallet API |
| Destination user not found | Recipient lookup empty | 404 | Client corrects to_username | Wallet API |
| Non-admin on admin endpoint | RolesGuard role check | 403 | Log in as admin | Wallet API |
| Database error mid-transaction | Prisma throws | 500, no balance change | Transaction rolled back; client may retry | Wallet API |

#### 7.5.5 Security and access control
- **Authentication:** POST /user and POST /auth/login return a JWT signed with HS256 using JWT_SECRET, with claims sub (user id), username, role, iat, and exp (JWT_EXPIRES_IN, default 24h). JwtAuthGuard (passport-jwt) verifies the signature and expiry on every protected request with algorithms: ['HS256'] pinned, so tokens signed with any other algorithm (including none) are rejected.
- **Token extraction:** Bearer first through ExtractJwt.fromAuthHeaderAsBearerToken(), then a raw JWT only when the header has no scheme prefix; any other scheme returns 401 (see 7.2).
- **Deleted users:** JwtStrategy.validate() loads the user by sub and returns 401 Unauthorized when the row no longer exists, so handlers never see a missing user and never return 500 for it. The loaded role is used for RolesGuard.
- **Passwords:** stored as bcrypt hashes. The cost comes from BCRYPT_ROUNDS (default 10 for development and tests, 12 recommended for production per OWASP).
- **Authorization:** JwtAuthGuard protects token endpoints. RolesGuard reads the @Roles('ADMIN') decorator metadata and returns 403 when the JWT role is not ADMIN on /admin/* endpoints. The admin is created by the seed script.
- **Input validation:** a global ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }) with class-validator DTOs. Unknown body fields on every endpoint, including the six Stoplight endpoints, return 400; Stoplight defines only the listed fields, so rejecting extras keeps the contract strict.
- **Secrets:** DATABASE_URL, JWT_SECRET, JWT_EXPIRES_IN, ADMIN_USERNAME, ADMIN_PASSWORD, BCRYPT_ROUNDS, and CORS_ORIGIN live in environment variables; .env.example is committed and .env is ignored. Startup env validation fails fast if JWT_SECRET is missing or shorter than 32 characters, or if any other value is invalid.
- **CORS:** enabled for the dashboard origin set in CORS_ORIGIN.

### 7.6 User interface
React + Vite + TypeScript with Ant Design (forms, table, layout), Axios, React Router, and MUI X Charts (`@mui/x-charts`, with its `@mui/material` and Emotion peer dependencies; only chart components are imported, and antd supplies all UI components).

- **Routes:** /login (public), / overview and /transactions (require a logged-in admin; non-admins see a forbidden state).
- **Axios:** a request interceptor adds Authorization: Bearer <token>; a response interceptor clears the token and redirects to /login on 401.
- **Login:** Ant Design Form with required-field validation and a clear error on 401. Only the JWT is kept in localStorage. The user object (id, username, role) lives only in AuthContext memory: it is set from the POST /auth/login response and restored on reload through GET /auth/me, which also catches an expired token or a deleted user.
- **Session end:** the layout header has a Sign Out button that clears localStorage and redirects to /login. The non-admin forbidden screen has the same Sign Out button, so a non-admin login can leave the page. A 401 response (including an expired JWT) does the same through the Axios response interceptor.
- **Production hardening:** if the dashboard and API are served from the same site, the JWT can move to an HttpOnly; Secure; SameSite cookie so scripts cannot read it. This is post-MVP because localStorage with Bearer headers works across the separate Vercel and Railway origins without CSRF handling.
- **Overview:** KPI cards plus daily volume (line) and type breakdown (doughnut) charts from GET /admin/analytics/summary, and a top users (bar) chart from the Stoplight endpoint GET /top_users, with loading, empty, and error states.
- **Transactions:** Ant Design Table with server-side pagination, debounced search by username, type and date range filters, and sorting, backed by GET /admin/transactions. Each request passes an AbortController signal to Axios and aborts the previous request, so a slow earlier response never overwrites a newer result.
- **State:** local component state and one AuthContext.

### 7.8 Risks
| Risk name | Severity | Probability | Impact | Mitigation | Risk owner | Strategy |
|---|---|---|---|---|---|---|
| Concurrent overdraft or double spend | High | Medium | Negative balance, incorrect ledger | Row locks in id order, balance check under lock, CHECK constraint, parallel transfer test | Erick | Mitigate |
| Prisma Decimal serializes as a string | Medium | High | Wrong JSON types in responses | One mapper converts Decimal to number; contract tests check types | Erick | Mitigate |
| JSON number precision for DECIMAL(24,8) | Low | Low | Very large balances with 8 decimals exceed IEEE 754 double precision when sent as JSON numbers | Stoplight requires number types; topups are capped below 10000000; documented limit, string amounts would be a post-MVP contract change | Erick | Accept |
| Ambiguous username meaning in /top_transactions_per_user | Low | Medium | Reviewer expects another meaning | Documented in openapi.yaml; one query to change | Erick | Accept |
| Weak or leaked JWT_SECRET | High | Low | Forged tokens, unauthorized access | Random secret of at least 32 characters from the environment, startup fails when it is missing or short, HS256 pinned on verification, never committed | Erick | Mitigate |
| JWT in localStorage | Medium | Low | Exposed to XSS | React escaping, no raw HTML injection, expiring tokens; HttpOnly cookie as production hardening | Erick | Mitigate |
| Railway account needs an active plan before projects can be created | Medium | High | No live URL (optional plus point) | Select the Free or Hobby plan; Docker Compose works for reviewers | Erick | Mitigate |
| Stoplight contract drift | High | Low | Lost correctness points | Integration tests assert status codes and shapes against openapi.yaml | Erick | Mitigate |

### 7.10 Testing plan
Every case below is a named automated test. Backend integration tests run against a real PostgreSQL test database.

**Backend**

| Area | Happy paths | Unhappy paths |
|---|---|---|
| Register | 201 with a JWT whose signature verifies and whose sub is the new user; optional password stored as bcrypt hash | Empty username 400; duplicate username 409 |
| Balance | 200 with balance; new user is 0; Bearer and raw JWT header forms both accepted | Missing token 401; malformed token 401; Basic <token> 401; token with a bad signature 401; token signed with another algorithm 401; expired token 401; valid token for a deleted user 401 |
| Topup | 204; boundaries 0.00000001 and 9999999.99999999 | 0, negative, 10000000, missing, non-numeric, 9 decimals, unknown extra field 400; 401 |
| Transfer | 204; both balances change; ledger row written | Insufficient balance 400; unknown recipient 404; self-transfer 400; invalid amount 400; 401 |
| Top transactions | Transfer credits and debits included; topups excluded; sorted by absolute value DESC; debits negative; max 10 | No transfers returns []; 401 |
| Top users | Outbound transfers only; top 10 order; users without transfers listed with 0; admin excluded | No users returns []; 401 |
| Extensions | Login returns a JWT and user; GET /auth/me returns role; admin list paginates, searches, filters, sorts; chart summary returns aggregates with zero-filled days | Wrong password, unknown user, user without password 401; non-admin on admin endpoints 403; invalid query 400 |

**Integration extras**

- **Double-spend test:** sender balance 100, 20 parallel transfers of 10; exactly 10 return 204, 10 return 400, final sender balance 0.
- **Opposite transfers:** A to B and B to A run in parallel and finish without deadlock.
- **DB constraints:** direct SQL setting a negative balance is rejected by CHECK.
- **Domain unit tests:** Wallet credit() and debit() keep the balance >= 0 and within DECIMAL(24,8), and Money math stays exact (for example 0.1 + 0.2 = 0.3).
- **Contract:** response status codes and shapes are asserted against openapi.yaml.

**Foundation**

- Env validation: valid env passes; missing DATABASE_URL, JWT_SECRET shorter than 32 characters, and non-numeric BCRYPT_ROUNDS fail at startup.
- GET /health returns 200.

**Frontend (Vitest, React Testing Library, in-memory fake services injected through ServicesProvider)**

- Login: success navigates to the dashboard; wrong credentials show an error; empty fields show validation messages.
- Route guards: logged-out visitors are redirected to /login; non-admins see the forbidden state.
- Transactions: table renders; pagination, search, and filters request the right query; a newer query aborts the older request so stale responses are ignored; loading, empty, and error states render.
- Charts: render with data and handle empty data (SVG output queried in the DOM).
- Axios: a 401 response clears the token and redirects to /login; the request interceptor sends Authorization: Bearer <token>.
- Session: localStorage holds only the JWT; reload restores the user through GET /auth/me; Sign Out in the header and on the forbidden screen clears localStorage and redirects to /login.
- Manual walkthrough: login, search, filter, pagination, sorting, and charts are checked by hand in the browser against the local API.

### 7.12 Deployment plan
- **Environment:** DATABASE_URL, JWT_SECRET (at least 32 characters), JWT_EXPIRES_IN (default 24h), ADMIN_USERNAME, ADMIN_PASSWORD, BCRYPT_ROUNDS (default 10), CORS_ORIGIN, and VITE_API_BASE_URL for the dashboard.
- **Local:** Docker Compose runs PostgreSQL; the API runs with prisma migrate deploy and the seed; the Vite dev server runs on :5173.
- **Live (optional plus point):** Railway service for the API (Dockerfile, runs migrations on start) with DATABASE_URL referencing the Railway Postgres service and JWT_SECRET set as a Railway variable; dashboard on Vercel or Railway with VITE_API_BASE_URL pointing to the API.
- **Order:** deploy Postgres and API, seed the admin, smoke test the six Stoplight endpoints and login, deploy the dashboard, verify login, table, and charts, then add live URLs to the README.
- **Abort:** stop if a Stoplight endpoint differs from the spec or migrations fail.

Phased delivery (small, focused commits, one phase reviewed by Erick before the next starts; details in DEVELOPMENT_PLAYBOOK.md and progress in PROGRESS.md): Phase 1 foundation and database; Phase 2 auth and users; Phase 3 wallet operations; Phase 4 transaction queries and admin views; Phase 5 frontend dashboard, README, architecture brief, and deployment.

### 7.13 Rollback plan
- Redeploy the previous Railway or Vercel deployment, or revert the commit and redeploy.
- MVP migrations only add tables, columns, and indexes, so redeploying the previous app version stays compatible.
- If cloud deployment is unavailable, reviewers run Docker Compose locally.

## 8. Further considerations
### 8.3 Cost analysis
- Local development costs nothing. Railway's Free plan or 30-day trial includes $5 of usage credit, which covers a small API plus Postgres for the review period. Hobby costs $5 per month if always-on service with no sleep is preferred. Vercel static hosting for the dashboard fits its free tier.

### 8.5 Alternatives
| Alternative | Why it was not chosen |
|---|---|
| Separate wallets table | Adds a join on every balance read while each user has one wallet |
| Database-backed random tokens stored as hashes in an api_tokens table | Needs an extra table and a database lookup on every request; JWTs are the recognized standard for stateless API auth and expire on their own |
| RS256 (asymmetric JWT signing) | Needs a key pair to manage; HS256 with one secret is enough for a single API service |
| HttpOnly cookie session for the dashboard | Needs same-site deployment or SameSite=None plus CSRF protection; Bearer headers are simpler across separate dashboard and API origins |
| Required password on POST /user | Would break the Stoplight contract |
| D3.js for charts | D3.js is a low-level building block for scales and shapes (MUI X Charts uses d3-scale and d3-shape internally), so building each chart by hand would take more code |
| Chart.js for charts | MUI X Charts was chosen by Erick on 14 Dec 2026 for its React-first declarative API and SVG output, which React Testing Library can assert directly in the DOM |
| Conditional UPDATE for transfers | Also correct; explicit FOR UPDATE with ordered locking is easier to explain and test |

### 8.7 Related links
- Assignment checklist: /workspace/coach/insignia-assignment/checklist.md
- Stoplight export with example values: [reference/stoplight-Assignment.yml](./reference/stoplight-Assignment.yml)
- Development playbook: [DEVELOPMENT_PLAYBOOK.md](./DEVELOPMENT_PLAYBOOK.md); standards: [STANDARDS.md](./STANDARDS.md); progress: [PROGRESS.md](./PROGRESS.md)
- Diagram sources: [diagrams/](./diagrams/index.mdx)
- Prisma interactive transactions: https://www.prisma.io/docs/orm/prisma-client/queries/transactions
- Ant Design components: https://ant.design/components/overview
