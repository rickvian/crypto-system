# Deployment Guide

How to publish the Insignia crypto wallet API and admin dashboard for reviewers (live URL plus point). Local development stays in [README.md](../README.md).

Last updated: 27 Dec 2026

---

## Overview

| Component | Suggested host | Notes |
|-----------|----------------|-------|
| PostgreSQL | Railway (one-click Postgres) | Same project as the API on Free tier |
| NestJS API | Railway service | `npm run build` + `npm run start:prod`; run migrations on deploy |
| React dashboard | Railway **Website** (static) or Vercel | Build with `VITE_API_BASE_URL` pointing at the live API |

---

## Railway Free plan (sufficient for demos)

Railway offers a **$0/month Free plan** with **$5 of usage credits per month** and **no credit card**. See [Railway Free plan docs](https://docs.railway.com/pricing/free-plan).

- Container services **sleep after idle** and wake on the next request (cold start is normal for reviewers).
- **Up to 3 services** per project fits **Postgres + API** on Free; host the static dashboard as a **Website** (does not sleep) or on Vercel.
- When a **30-day trial** ends, choose **Free** on [billing](https://railway.com/account/billing) to keep deploying without a Hobby subscription. Hobby ($5/month minimum) is only needed for always-on containers, custom domains on container services, and higher limits.

---

## Backend on Railway

### 1. Create project and Postgres

1. New project on [Railway](https://railway.com).
2. Add **PostgreSQL** (single-node is fine on Free).
3. Copy the `DATABASE_URL` (or reference it as `${{Postgres.DATABASE_URL}}`).

### 2. Add API service

1. Connect this repo or deploy from `backend/` root.
2. **Build command:** `npm ci && npm run build`
3. **Start command:** `npm run start:prod`
4. **Root directory:** `backend` if the monorepo is connected at repo root.

### 3. Environment variables

Set on the API service (see `backend/.env.example`):

| Variable | Production notes |
|----------|------------------|
| `NODE_ENV` | `production` |
| `PORT` | Railway sets `PORT`; Nest should listen on `process.env.PORT` |
| `DATABASE_URL` | From Railway Postgres |
| `JWT_SECRET` | Random string, **at least 32 characters** |
| `JWT_EXPIRES_IN` | e.g. `24h` |
| `ADMIN_USERNAME` | e.g. `admin` |
| `ADMIN_PASSWORD` | Strong password for reviewers (document in submission email) |
| `BCRYPT_ROUNDS` | `12` for production |
| `CORS_ORIGIN` | Comma-separated dashboard origins, e.g. `https://your-dashboard.up.railway.app` |

### 4. Migrations and seed (once per environment)

In a Railway shell or one-off job:

```bash
cd backend
npx prisma migrate deploy
npx prisma db seed
```

### 5. Public URL

Generate a `*.up.railway.app` domain for the API service. Put it in the submission README under **Live demo**.

---

## Frontend (dashboard)

### Option A - Railway Website (static)

1. **Build locally or in CI** with the live API URL baked in:

```bash
cd frontend
npm ci
VITE_API_BASE_URL=https://your-api.up.railway.app npm run build
```

2. Deploy the `frontend/dist` folder as a Railway **Website** (static hosting on CDN).

### Option B - Vercel

1. Import the repo; set root to `frontend`.
2. Set `VITE_API_BASE_URL` to the Railway API URL.
3. Build command: `npm run build`; output: `dist`.

Ensure `CORS_ORIGIN` on the API includes the Vercel or Railway Website origin.

---

## Post-deploy verification

From your machine:

```bash
export API_BASE_URL=https://your-api.up.railway.app
export ADMIN_USERNAME=admin
export ADMIN_PASSWORD='your-seeded-password'
./scripts/smoke.sh
```

Or follow the sample `curl` walkthrough in [README.md](../README.md) against the live base URL.

---

## Submission checklist

1. Add **Live demo** URLs to [README.md](../README.md) (API, dashboard, demo login).
2. Invite reviewers to the Git repo or make it public (see [SUBMISSION_CHECKLIST.md](./SUBMISSION_CHECKLIST.md)).
3. Run smoke script after every deploy.

---

## Troubleshooting

| Symptom | Likely cause |
|---------|----------------|
| 502 / long first request | Free tier service was sleeping; retry after wake |
| CORS error in browser | `CORS_ORIGIN` missing dashboard URL |
| 503 on `/health` | Postgres sleeping or `DATABASE_URL` wrong |
| 401 on dashboard | Wrong `VITE_API_BASE_URL` or admin not seeded |

Dependencies are **lockfile-pinned** (`package-lock.json`). Run `npm audit` for advisories; avoid blind `npm audit fix --force` before submission.