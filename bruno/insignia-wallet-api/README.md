# Bruno collection - Insignia Crypto Wallet API

API requests and automated assertions for the NestJS backend. Open this folder in [Bruno](https://www.usebruno.com/) (Desktop or CLI).

## Prerequisites

- API running (`cd backend && npm run start:dev`)
- PostgreSQL up (`docker compose up -d db`)
- Migrations and seed applied (`npm run db:migrate && npm run db:seed`)

## Quick start

1. Start the API: `cd backend && docker compose up -d db && npm run start:dev` (migrations/seed per root README).
2. Open Bruno → **Open Collection** → select `bruno/insignia-wallet-api`.
3. In the top-right environment dropdown, choose **`local`** (matches `backend/.env.example` seeded admin: `admin` / `admin12345` and API `http://localhost:9000`).
4. Send **01-operations/health** or run folder **07-walkthrough** (sets tokens automatically).

### Local environment variables

Defined in `environments/local.bru` (committed, safe dev defaults):

| Variable | Default | Use |
|----------|---------|-----|
| `baseUrl` | `http://localhost:9000` | All HTTP requests |
| `frontendUrl` | `http://localhost:5173` | Reference only (dashboard) |
| `adminUsername` | `admin` | `POST /auth/login` |
| `adminPassword` | `admin12345` | Same as `ADMIN_PASSWORD` after seed |
| `defaultTopupAmount` | `500` | Manual topup bodies (optional) |
| `defaultTransferAmount` | `125.5` | Manual transfer bodies (optional) |
| `fixedDuplicateUsername` | `bruno_dup_fixed` | Duplicate-user 409 tests |

Runtime tokens (`aliceToken`, `bobToken`, `userToken`, `adminToken`, `soloToken`) are **empty until** you run register/login or **07-walkthrough**.

If you changed `backend/.env`, copy `adminPassword` (and `baseUrl` if not port 9000) into `environments/local.bru`, or copy `.env.example` → `.env` for CLI overrides.

## Recommended run order

| Folder | Purpose |
|--------|---------|
| `01-operations` | Health check |
| `07-walkthrough` | End-to-end Stoplight flow (register → topup → transfer → reports) |
| `02-spec-register` through `06-extensions-admin` | Focused happy/unhappy cases |
| `08-negative-and-edge` | Extra 400/401/403/404 cases |

## Variables (set by scripts)

| Variable | Set by |
|----------|--------|
| `aliceToken`, `bobToken` | Walkthrough / register requests |
| `aliceUsername`, `bobUsername` | Walkthrough |
| `adminToken` | `login-admin-happy` |
| `userToken` | Generic user register (some negative admin tests) |
| `runId` | Timestamp for unique usernames |

## CLI

```bash
npm install -g @usebruno/cli
cd bruno/insignia-wallet-api
bru run --env local
bru run --env local -f 07-walkthrough
```

## Contract reference

- [docs/openapi.yaml](../../docs/openapi.yaml)
- Swagger UI: `{{baseUrl}}/api/docs`