# Insignia Crypto Wallet

Full-stack take-home assignment for Insignia ("Tech Test_FS_OKTOBER 2024"):

- **Backend:** crypto wallet REST API built with Node.js, NestJS, PostgreSQL, and Prisma, implementing the six endpoints of the Insignia Stoplight spec.
- **Frontend:** React admin dashboard with Ant Design, Axios, and Chart.js (planned for Phase 5).

> Status: work in progress, delivered phase by phase. See [docs/PROGRESS.md](docs/PROGRESS.md).

## Documentation

| Document | Purpose |
|---|---|
| [docs/TDD.md](docs/TDD.md) | Technical Design Document |
| [docs/openapi.yaml](docs/openapi.yaml) | OpenAPI 3.0.3 contract (served by Swagger UI at `/api/docs`) |
| [docs/diagrams/index.mdx](docs/diagrams/index.mdx) | Mermaid architecture diagrams |
| [docs/DEVELOPMENT_PLAYBOOK.md](docs/DEVELOPMENT_PLAYBOOK.md) | Phases, tasks, and verification approach |
| [docs/STANDARDS.md](docs/STANDARDS.md) | Coding, architecture, commit, and testing standards |
| [docs/PROGRESS.md](docs/PROGRESS.md) | Living progress tracker |
| [AGENTS.md](AGENTS.md) | Context for incoming engineers and AI agents |

## Environment Variables
This is a practice take-home project, so environment variables are intentionally provided in plain text in `.env.example` (at both the repo root and `backend/.env.example`) for easy local copying without masking or redaction. Copy `.env.example` to `.env` to run locally.

Build and run instructions will be added as the backend and frontend land.
