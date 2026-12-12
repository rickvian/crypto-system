# AGENTS.md - Insignia Crypto Wallet

Context for any engineer or AI agent picking up this repository. Read this file first, then the documents it points to.

## What this project is
Erick's (Rickvian Aldi) full-stack take-home assignment for Insignia, "Tech Test_FS_OKTOBER 2024" (maximum 7 days):

- **Backend:** a crypto wallet REST API in Node.js with NestJS, PostgreSQL, and Prisma, implementing the six endpoints in the Insignia Stoplight spec: POST /user, GET /balance, POST /topup, POST /transfer, GET /top_transactions_per_user, GET /top_users. Protected endpoints take a token in the Authorization header, and a wallet balance must never drop below 0.
- **Frontend:** a React.js admin dashboard with Ant Design, Axios, and Chart.js: username and password login, a paginated, searchable, filterable transaction list, and charts.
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
| [docs/STANDARDS.md](docs/STANDARDS.md) | Coding, architecture, industry-standard defaults, commit and testing rules |
| backend/ | NestJS API (domain, application, infrastructure, presentation, config) |
| frontend/ | React dashboard (Phase 5, not created yet) |

## How to work here
1. **Phase-gate workflow:** build one phase at a time (see the playbook). When a phase is finished, update docs/PROGRESS.md, report the result, and wait for Erick's review before starting the next phase.
2. **Spec first:** change TDD.md and openapi.yaml before code when behaviour changes. Never alter the six Stoplight endpoints' paths, fields, or status codes.
3. **Industry-standard default rule:** when the spec is silent, use the recognized ecosystem standard, never a homegrown mechanism (docs/STANDARDS.md section 2).
4. **Commit rule:** small, meaningful, reviewable Conventional Commits, one logical step each, never a big-bang commit (docs/STANDARDS.md section 5).
5. **Tests:** happy and unhappy paths for everything; build, lint, and tests must pass before reporting (docs/STANDARDS.md sections 6-7).
6. **Writing style:** plain hyphens "-" only in docs.

## Quick commands (backend)
```bash
cd backend
cp .env.example .env            # then set JWT_SECRET (>= 32 chars) and ADMIN_PASSWORD
docker compose up -d db          # PostgreSQL 16 on localhost:5432
npm ci
npx prisma migrate deploy && npx prisma db seed
npm run start:dev                # http://localhost:3000/health, Swagger UI at /api/docs
npm test                         # unit tests
```
