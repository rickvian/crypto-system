# AGENTS.md - Insignia Crypto Wallet

Context for any engineer or AI agent picking up this repository. Read this file first, then the documents it points to.

## What this project is
Erick's (Rickvian Aldi) full-stack take-home assignment for Insignia, "Tech Test_FS_OKTOBER 2024" (maximum 7 days):

- **Backend:** a crypto wallet REST API in Node.js with NestJS, PostgreSQL, and Prisma, implementing the six endpoints in the Insignia Stoplight spec: POST /user, GET /balance, POST /topup, POST /transfer, GET /top_transactions_per_user, GET /top_users. Protected endpoints take a token in the Authorization header, and a wallet balance must never drop below 0.
- **Frontend:** a React.js admin dashboard with Ant Design, Axios, and a charting library (the brief gives Chart.js or D3.js as examples; this project uses MUI X Charts, `@mui/x-charts`): username and password login, a paginated, searchable, filterable transaction list, and charts.
- **Evaluation:** readability and solution design, correctness, unit tests (complete test cases are a plus), good use of asynchrony, live URL (plus), clean architecture (BIG plus), frequent Git commits.
- **Spec gaps** (password login, admin role, paginated transaction endpoint) are closed with additive extensions documented in docs/TDD.md 1.4 and marked [Extension] in docs/openapi.yaml.

Official brief (read-only, outside the repo): /workspace/coach/insignia-assignment/ (assignment-text.txt, backend-assignment-article.md, stoplight/). The Stoplight export with example values is mirrored at [docs/reference/stoplight-Assignment.yml](docs/reference/stoplight-Assignment.yml).

## Where things are
| Path | What |
|---|---|
| [docs/PROGRESS.md](docs/PROGRESS.md) | **Start here for status:** phases, what is done, commits, next steps |
| [docs/TDD.md](docs/TDD.md) | Technical Design Document (Erick's runbook template structure, sections 1-8) |
| [docs/openapi.yaml](docs/openapi.yaml) | API contract; Swagger UI at /api/docs |
| [docs/diagrams/index.mdx](docs/diagrams/index.mdx) | Mermaid diagrams (C4, layers, ERD, sequences) |
| [docs/DEVELOPMENT_PLAYBOOK.md](docs/DEVELOPMENT_PLAYBOOK.md) | Five phases, tasks, verification approach |
| [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md) | Assignment coverage, caveats, submission template |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Live deploy (Railway Free, Vercel) and `scripts/smoke.sh` |
| [docs/STANDARDS.md](docs/STANDARDS.md) | Coding, architecture, industry-standard defaults, commit and testing rules |
| [docs/guidelines/](docs/guidelines/) | Per-area commit review checklists (`backend.md`, `database.md`, `frontend.md`, `testing.md`, `git-branching.md`) plus `frontend-react.md` (React patterns, frontend layering, DI) and `architecture.md` (bridge rule, decision log) |
| backend/ | NestJS API (domain, application, infrastructure, presentation, config) |
| frontend/ | React admin dashboard (Vite, Ant Design, MUI X Charts) |

## How to work here
1. **Phase-gate workflow:** build one phase at a time (see the playbook). When a phase is finished, update docs/PROGRESS.md, report the result, and wait for Erick's review before starting the next phase.
2. **Spec first:** change TDD.md and openapi.yaml before code when behaviour changes. Never alter the six Stoplight endpoints' paths, fields, or status codes.
3. **Industry-standard default rule:** when the spec is silent, use the recognized ecosystem standard, never a homegrown mechanism (docs/STANDARDS.md section 2).
4. **Commit rule:** small, meaningful, reviewable Conventional Commits, one logical step each, never a big-bang commit (docs/STANDARDS.md section 5).
5. **Tests:** happy and unhappy paths for everything; build, lint, and tests must pass before reporting (docs/STANDARDS.md sections 6-7).
6. **Writing style:** plain hyphens "-" only in docs.

## Review Guidelines
After every commit, any agent or reviewer must inspect the change against the dedicated guideline document for each area touched:
1. [docs/guidelines/backend.md](docs/guidelines/backend.md) - Backend review checks (endpoints, auth, validation, error handling, tests).
2. [docs/guidelines/database.md](docs/guidelines/database.md) - Database review checks (schema, migrations, constraints, indexes, Prisma models).
3. [docs/guidelines/frontend.md](docs/guidelines/frontend.md) - Frontend review checks (components, state, API integration, auth flow, charts, pagination).
4. [docs/guidelines/testing.md](docs/guidelines/testing.md) - Testing review checks (`[happy path]`/`[unhappy path]`/`[edge case]` naming, broader integration-style tests, coverage).
5. [docs/guidelines/git-branching.md](docs/guidelines/git-branching.md) - Branching and pull request rules (one `phase-N-short-name` branch per phase, no commits on `main`, open and retain a PR into `main` until Erick confirms).
6. [docs/guidelines/architecture.md](docs/guidelines/architecture.md) - Bridge-then-refactor rule for moving rules into the domain, and the architecture decision log.
7. [docs/guidelines/frontend-react.md](docs/guidelines/frontend-react.md) - React anti-patterns, layered `frontend/src` structure, dependency injection through `ServicesProvider`, chart import boundary, and the Phase 5 PR checklist.

### Commit Review Rule
After each commit, consult the relevant guideline document(s) above and verify every applicable check passes before moving on to the next commit or task.

## Quick commands (backend)
```bash
cd backend
cp .env.example .env            # then set JWT_SECRET (>= 32 chars) and ADMIN_PASSWORD
docker compose up -d db          # PostgreSQL 16 on localhost:5432
npm ci
npx prisma migrate deploy && npx prisma db seed
npm run start:dev                # http://localhost:9000/health, Swagger UI at /api/docs
npm test                         # unit tests
npm run test:integration         # real PostgreSQL (throwaway database per suite)
```
