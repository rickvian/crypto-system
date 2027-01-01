# Submission Checklist, Caveats, and Gap Fixes

Living document for the Insignia full-stack take-home ("Tech Test_FS_OKTOBER 2024"): requirement coverage against the [Stoplight backend assignment](https://insignia.stoplight.io/docs/insignia-offline-assignment-test/22d24e537a04f-insignia-offline-assignment), the React admin dashboard brief, evaluation criteria, plus points, known caveats, and prioritized fixes before submission.

Last updated: 27 Dec 2026

---

## 1. Backend requirements (Insignia offline assignment)

| Requirement | Status | Evidence |
|-------------|--------|----------|
| Crypto wallet REST APIs per documentation | Met | Six Stoplight paths implemented; contract in [openapi.yaml](./openapi.yaml), Swagger at `/api/docs` |
| Node.js | Met | NestJS on Node 20+ |
| NestJS | Met | `backend/`, NestJS 11 |
| PostgreSQL + Prisma ORM | Met | Docker Compose + Prisma schema/migrations |
| Register new users | Met | `POST /user` |
| Read balance | Met | `GET /balance` |
| Deposit balance | Met | `POST /topup` |
| Transfer between wallets | Met | `POST /transfer` |
| List top N transactions by value per user | Met | `GET /top_transactions_per_user` |
| List overall top transacting users by value | Met | `GET /top_users` |
| Detailed README (build and run) | Met | [README.md](../README.md) |
| Source pushed to a Git remote | Met | `origin` → `github.com/rickvian/crypto-system` |
| Git version control / frequent commits | Met | Full history on `main` (phase PRs merged) |
| Code readability and solution design | Met (subjective) | Clean architecture layers, [TDD.md](./TDD.md), [guidelines/](./guidelines/) |
| Correctness | Met (strong signal) | Jest unit + Postgres integration tests |
| Unit tests on important files | Met | Domain, policies, env validation, OpenAPI loader, etc. |
| Good use of asynchrony | Met | `async`/`await`, transactional Prisma, concurrency tests |
| Plus: complete all test cases | Mostly met | Backend strong; frontend suites are smaller by design (Phase 6) |
| Plus: live URL | Gap (human) | Deploy per [DEPLOYMENT.md](./DEPLOYMENT.md); Railway Free tier is sufficient for demos |
| Plus: clean architecture and clean code | Met | See [ARCHITECTURE_BRIEF.md](./ARCHITECTURE_BRIEF.md) |

### Backend assignment text (reference)

The goal is to build a backend for a simple crypto wallet application, exposed as REST APIs per the documentation.

- Implement with **Node.js**, **NestJS**, **PostgreSQL**, and **Prisma ORM**.
- Include a **detailed README** and push source to a **Git remote** with **frequent commits**.
- Main functionalities: register users, read balance, deposit, transfer, top transactions per user, top transacting users.
- Evaluation: readability/design, correctness, unit tests, asynchrony.
- Plus points: complete tests, **live URL**, clean architecture.

---

## 2. Frontend requirements (Building an Admin Dashboard with React.js)

| Requirement | Status | Evidence |
|-------------|--------|----------|
| React.js project | Met | `frontend/` — Vite + React 19 + TypeScript |
| Version control (Git) | Met | Same monorepo as backend |
| Axios for API requests | Met | `frontend/package.json`, `services/http-client.ts` |
| Charting library (e.g. Chart.js or D3.js) | Met | MUI X Charts (`@mui/x-charts`); brief allows equivalents |
| Admin authentication (username + password) | Met | `LoginPage` → `POST /auth/login` |
| Paginated transaction list from backend | Met | `TransactionsPage` → `GET /admin/transactions` |
| Search option | Met | Debounced username search in `TransactionsFilters` |
| Filter option | Met | Type, UTC date range, reset |
| Charts for transaction data | Met | `OverviewPage` — daily volume, type breakdown, top users |
| Integrates with wallet backend | Met | `VITE_API_BASE_URL` in `frontend/.env` |

### Frontend brief text (reference)

- Web admin dashboard for a cryptocurrency wallet: **transaction list** and **charts**.
- Frontend interacts with the backend API from the wallet assignment.
- Setup: React project, Git, Axios, chart library.
- Login with username and password.
- Paginated transactions with **search** and **filter**.

---

## 3. Caveats, reviewer risk, and how to fix

### A. Gaps that affect plus points or first impression

#### 1. No live URL (API + dashboard)

| | |
|---|---|
| Risk | Assignment lists deploying results so reviewers can see the product. Misses an explicit plus point; reviewers may not run locally. |
| Fix | 1. **Railway** (or similar): Postgres + Nest API (`PORT`, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`; run `prisma migrate deploy` and seed on deploy). 2. **Vercel** or Railway static: build `frontend` with `VITE_API_BASE_URL` pointing at the live API. 3. Add a **Live demo** section to [README.md](../README.md) with API URL, dashboard URL, and demo login. 4. Optional: [DEPLOYMENT.md](./DEPLOYMENT.md) with env vars and migrate/seed steps. |

#### 2. Private Git remote

| | |
|---|---|
| Risk | Reviewers need repository access. A private repo without invite looks incomplete. |
| Fix | Add reviewers as collaborators, or make the repo public for the review window. State repo URL and access in the submission email. |

---

### B. Behavioral and spec nuances (usually fine if documented)

#### 3. Extra JSON fields on the six Stoplight endpoints return 400

| | |
|---|---|
| What | Global `ValidationPipe({ forbidNonWhitelisted: true })` in `backend/src/app.setup.ts` rejects unknown properties with **400** on all endpoints, including `POST /user`, `/topup`, etc. |
| Risk | Reviewers sending extra fields get 400; strict readers may question compatibility with the Stoplight document (which does not define extra fields). |
| Fix (pick one) | **A (recommended):** Document in README and TDD: unknown request fields return 400. **B (strictest spec match):** Relax `forbidNonWhitelisted` only on the six Stoplight DTOs. **C:** Add integration tests asserting extra fields → 400. |

#### 4. `GET /top_transactions_per_user` and topups

| | |
|---|---|
| What | Stoplight describes transfer credits and debits; [TDD.md](./TDD.md) and [openapi.yaml](./openapi.yaml) use **TRANSFER** rows only (topups excluded). |
| Risk | A literal Stoplight reading might expect topups in the list. |
| Fix | Document in README/TDD with a pointer to `backend/test/reports.int.spec.ts`. Ensure integration tests clearly show topup-only users get transfers-only semantics. |

#### 5. Dashboard requires APIs outside the Stoplight six

| | |
|---|---|
| What | `POST /auth/login`, `GET /auth/me`, `GET /admin/transactions`, `GET /admin/analytics/summary` are marked **[Extension]** in openapi.yaml. |
| Risk | Low if explained; required for login, list, and charts. |
| Fix | Cover note: six endpoints unchanged; extensions documented in openapi.yaml. |

#### 6. Chart library is MUI X Charts, not Chart.js or D3

| | |
|---|---|
| What | Frontend brief says "e.g. Chart.js or D3.js"; project uses `@mui/x-charts`. |
| Risk | Very low given "e.g." wording. |
| Fix | One line in README: charts via MUI X Charts (any charting library allowed). |

---

### C. Quality and CI gaps (polish, not core compliance)

#### 7. Frontend unit test: `localStorage` under Vitest/jsdom

| | |
|---|---|
| What | `frontend/src/services/http-client.test.ts` can fail when `window.localStorage` is undefined in `beforeEach`. |
| Risk | Red frontend `npm test` hurts the "complete all test cases" plus point. |
| Fix | Polyfill `localStorage` in `frontend/src/test/setup.ts`, or use `createMemoryTokenStorage()` for unit tests and guard real `localStorage` tests. Run `cd frontend && npm test` until all suites pass. |

#### 8. No documented production smoke after deploy

| | |
|---|---|
| What | Integration tests cover local Postgres; live deploy can fail on CORS, secrets, or missing migrations. |
| Fix | After deploy, run the README `curl` walkthrough against the live base URL. Optional: `scripts/smoke.sh` for `/health`, login, one topup; link from README. |

#### 9. CORS and secrets on deploy

| | |
|---|---|
| What | `CORS_ORIGIN` must include the dashboard origin; `JWT_SECRET` at least 32 characters; production `BCRYPT_ROUNDS` per TDD. |
| Fix | Deployment checklist: set `CORS_ORIGIN`, strong `JWT_SECRET`, `NODE_ENV=production`, run migrate + seed once. |

#### 10. `npm audit` warnings

| | |
|---|---|
| What | Deprecation and vulnerability notices during `npm ci`. |
| Risk | Unlikely to be graded; avoid blind `npm audit fix --force` before submission. |
| Fix | Optional README note: dependencies lockfile-pinned; upgrades scheduled post-submission. |

---

## 4. Submission packaging

| Item | Suggestion |
|------|------------|
| Single entry point | Submission email and README: repo URL, branch `main`, Docker + backend + frontend run steps, demo credentials. |
| Demo data | Run the README sample `curl` walkthrough once so the dashboard is not empty on first login. |
| Documentation pointers | `docs/TDD.md`, OpenAPI/Swagger (`/api/docs` or live equivalent). |
| Git history | Phase branches and PRs show evolution; `main` is the canonical submission branch. |

---

## 5. Prioritized action list

| Priority | Action | Closes | Repo status |
|----------|--------|--------|-------------|
| P0 | Grant repo access or make public | Remote / reviewer access | **You** — GitHub visibility or invites |
| P0 | Deploy API + database + frontend; fill Live demo table in README | Plus: live URL | **You** — follow [DEPLOYMENT.md](./DEPLOYMENT.md) |
| P1 | Fix frontend Vitest `localStorage` setup | All frontend tests green | **Done** — `frontend/src/test/setup.ts` |
| P1 | README notes: extensions, unknown fields → 400, chart library, live smoke | Spec nuance | **Done** — [README.md](../README.md) |
| P2 | Add DEPLOYMENT.md and post-deploy smoke | Deploy reliability | **Done** — [DEPLOYMENT.md](./DEPLOYMENT.md), [scripts/smoke.sh](../scripts/smoke.sh) |
| P3 | Document forbidNonWhitelisted (vs relax on six endpoints) | Edge-case spec pedantry | **Done** — document only; tests in `backend/test/*` |
| P3 | Explicit note on top_transactions = TRANSFER only | Stoplight wording | **Done** — README + TDD FR-6 + `reports.int.spec.ts` |

---

## 6. Not required for core compliance

- Switching from MUI X Charts to Chart.js/D3 only because of example wording in the brief.
- Removing clean architecture or collapsing backend/frontend layout.
- Features beyond login, transaction list, search/filter, and charts.
- Re-merging phase branches if `main` already contains the full stack.

---

## 7. Cover email template (draft)

```text
Subject: Insignia Tech Test - Full Stack Crypto Wallet (Erick / Rickvian Aldi)

The solution implements all six Stoplight wallet endpoints with NestJS,
PostgreSQL, and Prisma, plus documented [Extension] APIs for admin login
and the dashboard (POST /auth/login, GET /auth/me, GET /admin/transactions,
GET /admin/analytics/summary).

The React admin dashboard provides username/password login, server-side
paginated transactions with search and filters, and transaction charts
(Axios + MUI X Charts).

Included: README, TDD (docs/TDD.md), OpenAPI/Swagger, automated tests
(Jest unit + Postgres integration; Vitest on the frontend), and
docs/SUBMISSION_CHECKLIST.md for requirement mapping and caveats.

Live demo:
- API: [URL]
- Dashboard: [URL]
- Login: admin / [password from seed or documented demo creds]

Repository: [URL] — [public | collaborators invited on DATE].

Note: Unknown JSON fields on requests return HTTP 400 by design (see README).
```

---

## 8. Local verification commands

```bash
# Backend (from backend/)
docker compose up -d db
npm ci
npm run db:migrate && npm run db:seed
npm run build && npm run lint && npm test && npm run test:integration

# Frontend (from frontend/)
npm ci
cp -n .env.example .env
npm run build && npm run lint && npm test
```

---

## Related documents

| Document | Purpose |
|----------|---------|
| [README.md](../README.md) | Setup and usage |
| [TDD.md](./TDD.md) | Technical design and functional requirements |
| [openapi.yaml](./openapi.yaml) | API contract |
| [PROGRESS.md](./PROGRESS.md) | Phase history and live URL next steps |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Railway/Vercel deploy and smoke script |
| [ARCHITECTURE_BRIEF.md](./ARCHITECTURE_BRIEF.md) | Architecture plus points |
| [reference/stoplight-Assignment.yml](./reference/stoplight-Assignment.yml) | Mirrored Stoplight export |