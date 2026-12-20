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
| **Auth** | Email/password registration, bcrypt at rest, HS256 access JWTs (15 min), opaque SHA-256 refresh tokens (7 days), single-flight refresh on 401. |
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

#### Signup and profile

Signup collects first and last name (both required), email, password, date of birth (18+), required terms acceptance, and an optional phone. The form shows only the Terms checkbox. The client sends `age_consent_personalization: true` and `marketing_consent: false` on its own; users change both later under Account > Privacy. Email stays the unique identifier.

`POST /api/auth/register` creates the account and returns the same token envelope as login (`201`); `POST /api/auth/login` is password only (`200`). Both are public and per-IP limited, and `REGISTRATION_ENABLED=false` closes signup. Wrong email and wrong password return the same `401`. A duplicate email returns `409`.

The phone is optional and unverified: a US or Canadian number (`+1` or 10 digits, area code and exchange starting 2 to 9) is normalized to E.164 and stored, never texted and never marked verified. Several accounts may share one number. The date of birth is stored as a date and checked server-side (`You must be 18 or older to create an account`); age and age bracket are derived at read time. Date of birth, phone and passwords are never logged or put in JWT claims.

`GET` and `PUT /api/profile` (Bearer-protected, owner only) return the profile, including the owner's own `phone`, derived `age` and `age_bracket`, and `show_profile_prompt`, which is true while fewer than 2 prompts were skipped and no answer is stored. Profile answers need `age_consent_personalization`. `PUT` is a partial update that also accepts `marketing_consent`, `first_name`, `last_name` (trimmed, not blank, at most 100 characters) and `phone` (normalized to E.164; an empty string clears it). Migration `006_phone_profile.sql` adds the nullable columns. See `backend/openapi.yaml` for the schemas.

#### Budgets

`GET /api/budgets?month=YYYY-MM`, `PUT /api/budgets/{category_primary}` and `DELETE /api/budgets/{category_primary}` (all Bearer-protected, see `backend/openapi.yaml`) manage monthly category limits. Spend comes from one shared repository aggregation, `MonthlyCategorySpend`: outflows only, UTC month boundaries, `INCOME`, `TRANSFER_IN`, `TRANSFER_OUT` and `LOAN_PAYMENTS` always excluded, pending included only when the caller asks (budgets do; later history views should not). Migration `004_budgets.sql` creates `finsight.budgets`.

#### Learn

`GET /api/learn/progress`, `PUT /api/learn/progress/{lesson_id}`, `DELETE /api/learn/progress`, `PUT /api/learn/profile` and `DELETE /api/learn/profile` (all Bearer-protected, see `backend/openapi.yaml`) store lesson completions and an optional, user-declared profile for the Learn tab. The profile holds `monthly_income_band` (one of `under_2k`, `2k_4k`, `4k_6k`, `6k_9k`, `9k_plus`), `has_children` and `has_student_loans`, all nullable; `PUT` is a partial update where `null` clears a field. Profile values are never logged. Completions are idempotent and capped at 100 per user. Migration `006_learn.sql` creates `finsight.learn_progress` and `finsight.learn_profile`.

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

#### Account and legal routes

Clicking the profile icon opens the account page at `/account`, with a vertical tab list (all routes require sign in):

| Route | Tab |
| --- | --- |
| `/account` | General: email, editable name and phone, and the saved profile answers |
| `/account/banks` | Linked banks, moved off the main dashboard |
| `/account/appearance` | Light and dark theme |
| `/account/privacy` | Personalization and marketing consent toggles, both editable via `PUT /api/profile` |
| `/account/security` | Security settings |

`/dashboard/accounts` redirects to `/account/banks`. `/terms` and `/privacy` are public pages, linked from the signup Terms checkbox.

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
3. Set env vars: `PLAID_CLIENT_ID`, `PLAID_SECRET`, `PLAID_ENV=sandbox`, `CLAUDE_API_KEY`, `CLAUDE_MODEL`, `JWT_SECRET` (32+ random bytes), `ENCRYPTION_KEY` (exactly 32 chars), `ALLOWED_ORIGINS=https://your-frontend.vercel.app`. Optional: `REGISTRATION_ENABLED=false` to close public signup.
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
│   │   ├── main.go       # boot: connect DB, run migrations, init Plaid + auth, listen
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
