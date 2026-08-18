# ANANKE

# Development Setup

**Version:** 1.0

**Status:** Draft

---

# Purpose

Step-by-step instructions to get the backend running locally from a fresh
checkout. Verified end-to-end during Phase 1.8 (Backend Quality Gate) by
actually deleting `node_modules`, reinstalling, and bootstrapping a brand
new, empty database against an isolated container.

---

# Requirements

- **Node.js**: v22.x (developed and verified against v22.15.0). No `engines` field is enforced in `package.json` yet — this is the version actually tested.
- **npm**: v10.x (bundled with Node 22).
- **PostgreSQL**: 16.x (the project uses `postgres:16-alpine` via Docker — see below). A native PostgreSQL 16 install also works if you'd rather not use Docker.
- **Docker + Docker Compose**: only required if you want the pre-configured `docker-compose.yml` Postgres service. Not required if you point `DATABASE_URL` at a Postgres instance you already have.
- **Anthropic API key**: optional. Without it, `POST /api/v1/chat` will return `503 AI_PROVIDER_UNAVAILABLE` for every request — every other endpoint works normally without a key.

---

# Installation

From the repository root (this is an npm workspace — `backend` is the only workspace member today):

```bash
npm install
```

This also runs `prisma generate` automatically via a `postinstall` hook — **do not skip this step or assume `npm install` alone leaves the project ready to compile**; without `prisma generate` having run, `npx tsc --noEmit` fails with "Module '@prisma/client' has no exported member" errors, because the Prisma Client is a generated artifact, not a checked-in one. If you ever need to regenerate it manually (e.g. after pulling a schema change from git): `npm run prisma:generate --workspace=backend`.

---

# Environment configuration

```bash
cp backend/.env.example backend/.env
```

All variables required or recognized by the backend, exactly as validated by `src/infrastructure/config/env.config.ts`:

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | optional (default 3000; `.env.example` sets 3001) | HTTP port |
| `DATABASE_URL` | **yes** | Postgres connection string |
| `SINGLE_USER_ID` | **yes** (must be a valid UUID) | The single Phase 1 user every request is stamped with |
| `SINGLE_USER_NAME` | **yes** | Display name for that user, used by the seed script |
| `FRONTEND_URL` | optional (default `http://localhost:4200`) | Single allowed CORS origin — never a wildcard |
| `ANTHROPIC_API_KEY` | optional | Real Claude access; leave empty to develop against everything except live chat |
| `ANTHROPIC_MODEL` | optional (default `claude-sonnet-5`) | Claude model id |
| `ANTHROPIC_MAX_TOKENS` | optional (default 4096) | Max response tokens |
| `ANTHROPIC_TIMEOUT_MS` | optional (default 30000) | Anthropic client request timeout |
| `NODE_ENV` | optional | `development` / `test` / `production` |

`.env.example` was audited during Phase 1.8 and already lists every variable above except `NODE_ENV` (which every variable being optional means it's safe to omit).

---

# Database

## Option A — Docker (recommended)

```bash
docker compose up -d postgres
```

Starts Postgres 16 on `localhost:5433` (mapped from container port 5432 — chosen to avoid colliding with a locally installed Postgres on the default 5432). Matches the `DATABASE_URL` already in `.env.example`.

## Option B — existing PostgreSQL install

Create a database and user matching your `DATABASE_URL`, then point `DATABASE_URL` at it. No Docker-specific behavior is required by the app itself.

## Migrations

```bash
npm run prisma:migrate --workspace=backend
```

Runs `prisma migrate dev`, applying `prisma/migrations/20260805211759_init` (the only migration that exists today). For a non-interactive/CI-style apply (no prompt, no drift detection), use `npx prisma migrate deploy --workspace=backend` instead — this is what Phase 1.8's clean-environment test used.

## Seed

```bash
npm run prisma:seed --workspace=backend
```

Idempotent — safe to run multiple times. Creates/updates:

- The single user (`SINGLE_USER_ID`/`SINGLE_USER_NAME`).
- Its `FinancialProfile` — **only on first creation**: `monthlyIncome=500000` (R$5,000), `investmentGoal=100000` (R$1,000/month), `currency=BRL`. If a profile already exists (e.g. you've since changed it via `PUT /profile`), the seed never overwrites it — it only ever fills in what's missing.
- 9 default categories (Transportation, Dating, Food, Shopping, Health, Entertainment, Housing, Bills, Other).
- 3 example budgets for the **current** planning period (Food R$800, Transportation R$400, Entertainment R$300) — computed against today's month/year every time the seed runs, not hardcoded to a fixed period, so re-seeding months later still produces "this month's" example budgets.

This gives a freshly seeded environment non-empty data to look at immediately (`GET /planning/projection`, `GET /budgets`) without needing to fabricate expense history.

---

# Running the app

```bash
npm run start:dev --workspace=backend
```

Watches for changes. `GET http://localhost:3001/api/v1/health` should return `{"status":"healthy"}` within a few seconds.

---

# Tests

```bash
npm run test --workspace=backend       # unit tests, no DB required
npm run test:e2e --workspace=backend   # e2e — requires the DB from the steps above, running
npx tsc --noEmit -p backend            # type-check only
```

E2e tests run serially (`--runInBand`) against the real dev database and expect the seeded categories/user to already exist — run migrations + seed before `test:e2e` at least once.

---

# Troubleshooting

**Banco indisponível / `P1001: Can't reach database server`**
Postgres isn't running or `DATABASE_URL` points at the wrong host/port. Check `docker compose ps` (if using Docker) and that the port in `DATABASE_URL` matches what's actually published (`.env.example` uses 5433, not Postgres's default 5432, specifically to avoid colliding with a locally installed Postgres).

**Porta ocupada / `EADDRINUSE`**
Something is already listening on the configured `PORT`. On Windows: `netstat -ano | findstr :3001` to find the PID, then inspect it (`Get-CimInstance Win32_Process -Filter "ProcessId=<pid>"`) before deciding whether to stop it — it may be a legitimate other project. This came up repeatedly during development because `nest start --watch`'s child process isn't always cleanly terminated when its parent is stopped.

**Migration pendente / schema drift**
`npx prisma migrate status --workspace=backend` reports pending migrations or drift. Run `npm run prisma:migrate --workspace=backend` to apply. Never hand-edit the database schema directly (per CLAUDE.md: "Never modify production databases manually").

**API key ausente**
Without `ANTHROPIC_API_KEY`, every other endpoint works normally; only `POST /api/v1/chat` returns `503 AI_PROVIDER_UNAVAILABLE`. This is expected, not a misconfiguration — the AI Conversation Layer has a `FakeAiProvider` test double used by the test suite specifically so a real key is never required to develop or test the rest of the backend.

**`Module '@prisma/client' has no exported member ...` / `tsc` fails right after a fresh `npm install`**
The Prisma Client wasn't generated. `npm install`'s `postinstall` hook should have handled this automatically — if it didn't (e.g. you ran `npm ci` with `--ignore-scripts`, or only deleted `node_modules/.prisma`), run `npm run prisma:generate --workspace=backend` manually.

**`nest start --watch` leaves orphaned processes**
Stopping the parent process (however you started it — a terminal, a background job) does not always stop the actual `node` child process it spawned, especially on Windows. If a later `npm install` fails with `EBUSY`/`resource busy` on a file inside `node_modules`, check for lingering `node.exe` processes pointing at this repo's `dist/` or `@nestjs/cli` before retrying.
