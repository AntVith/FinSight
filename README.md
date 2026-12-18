# FinSight - https://finsight-rose.vercel.app/

> Personal finance, decoded by AI. Plaid-linked transactions, Claude-powered insights, and a beautiful dashboard.

Built with a multi-agent workflow.

<p align="center">
  <img src="frontend/public/og-cover.svg" alt="FinSight cover" width="720" />
</p>

<p align="center">
  <a href="#live-demo"><img src="https://img.shields.io/badge/Live%20demo-coming%20soon-7c3aed?style=for-the-badge" alt="Live demo" /></a>
  <img src="https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript-3178c6?style=for-the-badge" alt="Frontend" />
  <img src="https://img.shields.io/badge/Backend-Go%201.21-00add8?style=for-the-badge" alt="Backend" />
  <img src="https://img.shields.io/badge/DB-PostgreSQL-336791?style=for-the-badge" alt="DB" />
</p>

FinSight links your bank with Plaid, syncs every transaction into PostgreSQL with idempotent upserts, asks Claude to narrate the story behind the numbers, and renders the whole thing in a thoughtfully designed React dashboard.

---

## Live demo

- **App:** _to be added once deployed_
- **One-click demo lane:** the landing page exposes a "Demo user" button (seeded First Platypus Bank, ~50 transactions, AI insights already generated)
- **Demo credentials (also work on the login form):** `demo@finsight.local` / `demoFinSight!2026`

> No real money, real banks, or real customers. Everything is sandbox.

## What it does

| Surface | Description |
| --- | --- |
| **Plaid Link** | OAuth handoff for 12,000+ institutions. Public token exchanged for an opaque access token persisted server-side. |
| **Transaction sync** | Streaming sync into Postgres. Idempotent upserts driven by `plaid_transaction_id`. Cursors persisted per item. |
| **Spending dashboard** | Category breakdown, top merchants, money-flow ribbon, full transaction ledger with month/amount filters. |
| **AI narration** | Claude generates summary + top categories + anomalies + recommendations. Runs async, polled with cancellation + backoff. |
| **Auth** | Email/password registration confirmed by an SMS code, SMS two-factor login for accounts with a verified phone, bcrypt at rest, HS256 access JWTs (15 min), opaque SHA-256 refresh tokens (7 days), single-flight refresh on 401. |
| **Demo lane** | Seed command provisions the demo user, links First Platypus Bank, runs a sync, generates initial insights. |

## Tech stack

**Frontend** — React 18 · TypeScript · Vite · Tailwind v4 · React Router v6 · Recharts · Axios · `react-plaid-link`

**Backend** — Go · chi router · PostgreSQL · `golang-jwt/jwt/v5` · `golang.org/x/crypto/bcrypt` · Plaid Go SDK · Anthropic Claude API

**Infra** — Frontend on Vercel, backend on Railway, embedded SQL migrations applied at boot.

## Architecture highlights

- **Async insight pipeline.** Plaid reconciliation completes on the user-facing path in well under a second. Claude regenerates the narrative on a background goroutine with a 120s timeout; the dashboard polls with a cancellation guard until the timestamp advances.
- **Single-flight refresh.** Axios response interceptor catches one 401, kicks off a single refresh, queues every concurrent request behind that one promise, retries them all on success, and forces a sign-out on failure.
- **Embedded migrations.** `//go:embed migrations/*.sql` bundles SQL into the binary. On boot we ensure a `schema_migrations` ledger table and apply any pending versions inside a transaction. Railway-friendly out of the box.
- **Env-driven CORS allowlist.** `ALLOWED_ORIGINS` (comma-separated) decides which origins receive the CORS headers. Dev falls back to `localhost:3000` + `localhost:5173`.
- **No `any` types.** Strict TypeScript throughout. Every Plaid + Claude shape is typed in `frontend/src/types/index.ts`.

## Local setup

### Prerequisites

- Go ≥ 1.21
- Node.js ≥ 20
- PostgreSQL 14+
- Plaid sandbox credentials ([plaid.com/docs/quickstart](https://plaid.com/docs/quickstart/))
- Anthropic API key for Claude

### Backend

```bash
cd backend
cp .env.example .env
# fill in PLAID_CLIENT_ID, PLAID_SECRET, CLAUDE_API_KEY, DATABASE_URL, JWT_SECRET
# set SMS_PROVIDER=fake for local dev (required; the server will not boot without it)
go mod tidy
go run ./cmd          # migrations apply automatically at boot
```

Seed the demo user (idempotent, links First Platypus Bank via Plaid sandbox and generates insights):

```bash
go run ./cmd/seeddemo
```

If `Update data` fails with a decrypt / Plaid error after rotating `ENCRYPTION_KEY`, or the demo item is stale, replace the link and re-sync:

```bash
go run ./cmd/seeddemo --force-relink
```

`ENCRYPTION_KEY` must be exactly 32 characters (`openssl rand -base64 24`). Changing it without `--force-relink` leaves encrypted Plaid tokens unreadable.

#### Signup and login with SMS verification

Signup collects first and last name, email, password, a US or Canadian phone number, date of birth (18+), required terms acceptance, and two unticked optional consents (`age_consent_personalization`, `marketing_consent`). Email stays the unique identifier; several accounts may share a phone number.

| Step | Route (all public, per-IP limited) | Result |
|---|---|---|
| Register | `POST /api/auth/register` | `201` with `status: challenge_required`, `purpose: signup`, `challenge_token`, `masked_phone`. No tokens; a 6-digit code is texted. |
| Confirm signup | `POST /api/auth/verify-phone` `{challenge_token, code}` | `200` with tokens (`status: authenticated`). |
| Resend | `POST /api/auth/resend-code` `{challenge_token}` | `200` with a fresh challenge; `429` with `Retry-After` inside the 30 s cooldown or past 5 sends per phone per hour. |
| Login | `POST /api/auth/login` | `200` with tokens when the account has no verified phone (legacy and demo accounts), otherwise `200` with `status: challenge_required`, `purpose: login` and a code texted to the masked number. |
| Confirm login | `POST /api/auth/login/verify` `{challenge_token, code}` | `200` with tokens. |

Codes are 6 digits, stored hashed, single use, valid 10 minutes, locked after 5 wrong attempts. Wrong email and wrong password return the same `401`; wrong, expired and used codes return one generic body: `400` on signup confirm, resend and add-phone (so the client's 401 refresh handling never fires), `401` on login confirm. Date of birth and the full phone number are never returned or logged; codes are never logged. Per-IP limits cover every route (10 sends per hour per IP across register and resend), plus per-phone and per-challenge limits; those limiters are process-local, while the 30 s cooldown and 5 sends per hour per phone are enforced in Postgres. Signups never verified within 24 hours are purged hourly. See `backend/openapi.yaml` for the schemas.

SMS delivery is chosen by `SMS_PROVIDER`: it is required with no default, and the server refuses to boot if it is unset or empty. `fake` must be chosen explicitly: it records messages in memory and delivers nothing, so it suits tests and local dev only; `twilio` sends through the Twilio Messages API and requires `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_MESSAGING_SERVICE_SID` (the server refuses to boot if any is missing, and never falls back to the fake). Set `SMS_PROVIDER=twilio` on every deployed environment, because the fake means no one can receive a code. There is deliberately no way to read a code from the fake sender outside tests, so a manual end-to-end run needs Twilio test credentials. Automated tests read codes from the in-memory fake.

#### Budgets

`GET /api/budgets?month=YYYY-MM`, `PUT /api/budgets/{category_primary}` and `DELETE /api/budgets/{category_primary}` (all Bearer-protected, see `backend/openapi.yaml`) manage monthly category limits. Spend comes from one shared repository aggregation, `MonthlyCategorySpend`: outflows only, UTC month boundaries, `INCOME`, `TRANSFER_IN`, `TRANSFER_OUT` and `LOAN_PAYMENTS` always excluded, pending included only when the caller asks (budgets do; later history views should not). Migration `004_budgets.sql` creates `finsight.budgets`.

#### Insight history and trends

Each insight run now appends a row to `finsight.insights` instead of overwriting one per user (migration `005_insight_history.sql` drops the per-user UNIQUE and adds `period_start` and `period_end`; existing rows are backfilled from their `created_at` month). The 12 most recent runs per user are kept. `GET /api/insights/history?limit=` (default 12, max 24; out of range returns 400) lists the latest insight per calendar month, and `GET /api/insights/trends?months=` (default 6, max 12; out of range returns 400) returns zero-filled monthly spend by category, oldest first. Both are Bearer-protected and use `MonthlyCategorySpend` with pending excluded. `top_categories` in a stored insight comes from that SQL, never from the model; the model output is parsed tolerantly (code fences, surrounding prose), retried once on a parse failure, and a run that still fails stores nothing. Logs carry only user id, run id, outcome, attempts and duration.

Database-backed tests skip unless `TEST_DATABASE_URL` points at a throwaway Postgres; run them with `TEST_DATABASE_URL=… go test -p 1 ./...` (the first run on an empty database applies migrations, so keep packages sequential).

### Frontend

```bash
cd frontend
cp .env.example .env
# defaults assume backend at http://localhost:8080
npm install
npm run dev           # http://localhost:5173
```

## Testing

```bash
# Backend (no database needed; repository and handler tests use go-sqlmock)
cd backend
go test ./...
go test ./... -coverpkg=./... -coverprofile=coverage.out && go tool cover -func=coverage.out | tail -1

# Frontend (Vitest + React Testing Library + MSW, needs Node 22.22.2+)
cd frontend
npm test                  # run once
npm run test:coverage     # run once with a v8 coverage report (frontend/coverage)
```

Tests use fake data only. Database-backed code is tested against `go-sqlmock`, never a live database. Code that calls the Plaid client (`internal/plaid`, `internal/accounts`, `internal/transactions`, and the link and sync handlers) is not covered.

## Deployment

### Backend (Railway)

1. New Railway project → "Deploy from GitHub repo" → point at `backend/`
2. Provision a PostgreSQL plugin; Railway will inject `DATABASE_URL`
3. Set env vars: `PLAID_CLIENT_ID`, `PLAID_SECRET`, `PLAID_ENV=sandbox`, `CLAUDE_API_KEY`, `CLAUDE_MODEL`, `JWT_SECRET` (32+ random bytes), `ENCRYPTION_KEY` (exactly 32 chars), `ALLOWED_ORIGINS=https://your-frontend.vercel.app`, `SMS_PROVIDER=twilio` with `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_MESSAGING_SERVICE_SID`. Optional: `REGISTRATION_ENABLED=false` to close public signup.
4. Optionally set `DEMO_USER_EMAIL` + `DEMO_USER_PASSWORD`, then seed against the **public** Postgres URL (not `railway run`, which injects the internal hostname): `DATABASE_URL='…' go run ./cmd/seeddemo`. Use `--force-relink` if tokens were encrypted under a previous key.
5. Migrations apply automatically on first boot

### Frontend (Vercel)

1. New Vercel project → import the repo → set root directory to `frontend`
2. Build command: `npm run build` · Output directory: `dist`
3. Environment variables: `VITE_API_URL=https://your-backend.up.railway.app`. Optionally `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` if you want the one-click demo button visible (these are public, only use with a sandbox account).

## Project layout

```
FinSight/
├── backend/
│   ├── api/              # chi router, CORS, handlers grouped by auth
│   ├── cmd/
│   │   ├── main.go       # boot: connect DB, run migrations, init Plaid + auth + SMS sender, listen
│   │   └── seeddemo/     # idempotent demo user provisioner
│   ├── db/
│   │   ├── db.go         # connection
│   │   ├── migrate.go    # embedded migration runner
│   │   ├── migrations/   # *.sql, applied in lexical order at boot
│   │   └── repository/   # query layer
│   └── internal/
│       ├── auth/         # JWT, bcrypt, refresh, BearerMiddleware
│       ├── budgets/      # budget status, pace projection, month parsing
│       ├── plaid/        # Plaid client + sandbox helpers
│       ├── transactions/ # sync orchestration
│       └── insights/     # Claude prompt + parsing
├── frontend/
│   └── src/
│       ├── api/client.ts # axios + interceptors (auth, refresh)
│       ├── auth/         # tokenStore, authExpiredNavigator
│       ├── components/   # one folder per UI section
│       ├── context/      # AuthContext, ThemeContext
│       ├── data/         # landing mock data
│       ├── hooks/        # usePlaidLink, useSyncRateLimit
│       ├── types/        # all type definitions
│       ├── utils/        # formatters, derivations
│       └── views/        # Landing, Login, Register, Connect, Dashboard
└── README.md
```

## Roadmap

- [ ] Income source clustering (recurring vs one-off)
- [ ] Budget envelope warnings (set targets, alert on drift)
- [ ] Multi-account aggregation across linked items
- [ ] Email digests via SES/Postmark
- [ ] CSV / Plaid Investments export

## Talk to the engineer

Built by [Anthony Vithayathil](https://www.linkedin.com/in/anthony-vithayathil-2256bb136/). PRs welcome, but the most useful signal is a thoughtful message about how you would extend it.

---

<p align="center"><sub>Sandbox by design · no live capital data · this is portfolio craft.</sub></p>
