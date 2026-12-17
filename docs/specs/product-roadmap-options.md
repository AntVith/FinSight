# Spec: Product roadmap options

- Slug: product-roadmap-options
- Status: draft

## Problem
FinSight is a read-only, one-shot analyzer: link a bank, sync, get one AI summary. There is no way to act on what it finds, no sense of time (trends, history), and no reason to return. This is an assessment of the current state and five ranked options, not a feature spec; each pick needs its own spec before engineering.

## Current state (from code, not README)
Works:
- Auth: register, login, refresh, logout, rate limits, single-flight refresh on 401.
- Plaid sandbox link, cursor sync, accounts with balances, 1 hour per-user sync cooldown, reconnect_required handling.
- Dashboard with 3 tabs (Overview, Transactions, Accounts): summary, category chart, top merchants, money-flow ribbon, transaction table with category, merchant, pending, account, date and amount filters (client-side, paged by "show more").
- One AI insight per user (summary, top categories, anomalies, 3 recommendations), async with polling. Demo seed lane.

Thin or half-built:
- Insights table is UNIQUE per user: each run overwrites the last, so there is no history or trend.
- Claude gets raw transactions only (no prior period, no accounts, no merchant_name) and `max_tokens` is 1000; the model output is parsed strictly or the run fails. Top categories are computed by the model, not the database, so totals can be wrong.
- `GET /api/transactions` has no pagination, date or filter params; the frontend loads everything and filters in memory. Fine for 50 rows, not for a year of data.
- No Go tests beyond crypto, plaid, ratelimit; no frontend test runner.
- README roadmap items (budgets, income clustering, multi-account, digests, export) are all unbuilt. README says React 18 and Go 1.21; the repo uses React 19 and Go 1.26.

Gaps: users can only read. No write endpoints except sync, link exchange and auth. No item removal or unlink, no password reset, no account deletion, no category overrides, no recurring or subscription detection, no notifications.

## Ranked options (TOP 3 marked)

### 1. TOP 3: Monthly budgets with drift warnings (size M)
Value: turns the dashboard from a report into a tool. User sets a monthly target per category and sees progress bars and "on pace to overspend" warnings. It is the most requested personal-finance behavior and builds on data already synced.
Work:
- Migration: `finsight.budgets` (user_id, category_primary, monthly_limit; unique per user and category).
- Backend: repository plus `GET/PUT/DELETE /api/budgets`, a spend-per-category-per-month query in SQL; openapi update.
- Frontend: new Budgets tab, progress component (Recharts or Tailwind bars), set-target form, types.
- Claude: optional, feed budgets into the insight prompt. Not required for v1.
Gates: migration (human). Reads financial data (CLAUDE.md Plaid/financial-data gate: explicit human approval). No new deps, no env vars.
Risk: needs sign convention agreement (Plaid positive = outflow) and exclusion of transfers and income; otherwise totals mislead.

### 2. TOP 3: Insight history and month-over-month trends (size M)
Value: answers "am I doing better than last month?", which one overwritten summary cannot. Gives the AI feature a visible payoff and a reason to return.
Work:
- Migration: drop the per-user UNIQUE on insights (or add `insight_runs` with period_start/end); append-only.
- Backend: compute category totals per month in SQL (deterministic, not model-derived), `GET /api/insights/history`, pass prior-period totals into the prompt, raise `max_tokens` and harden JSON parsing (retry once on parse failure).
- Frontend: trend chart (Recharts line or grouped bar) and a past-insights list on Overview.
Gates: migration (human); financial-data gate; Claude prompt carries transaction data, so logs must stay free of prompts (existing rule). No new deps.
Risk: sandbox data spans little history, so trends look thin; the demo seed may need richer fixtures (via `cmd/seeddemo` only).

### 3. TOP 3: Server-side transaction query plus search and CSV export (size S to M)
Value: makes the ledger scale and usable: text search, sort, date range, pagination, and a CSV download of the filtered view. Also removes the hidden risk that load-all breaks on real volumes. Delivers the README "CSV export" item.
Work:
- Backend: extend `GET /api/transactions` with `q`, `from`, `to`, `category`, `account_id`, `limit`, `cursor` and add an index migration (user_id, date desc); optionally `GET /api/transactions.csv`. Update openapi.
- Frontend: move filter state to query params and debounce search; CSV via the axios client (blob), never `fetch`.
Gates: migration only if an index is added (human); reads financial data (approval). No deps.
Risk: backwards compatibility with `DashboardOutletContext`, which assumes the full list; the Overview derivations also depend on it, so those need a separate summary endpoint. This is the main hidden cost, so size is closer to M.

### 4. Recurring charge and subscription detection (size M)
Value: "you pay $X a month across N subscriptions" is a strong, tangible insight and a good fit for the existing merchant data.
Work: heuristic detection in `backend/internal/` (same merchant, similar amount, roughly monthly cadence) or Plaid recurring endpoints; new `GET /api/recurring`; Subscriptions card on Overview. Migration only if results are persisted (can compute on read to avoid it).
Gates: financial-data approval; if using Plaid's recurring product, that is a Plaid integration change (explicit approval, and sandbox coverage needs confirming).
Pushback: sandbox data is synthetic and likely has few true recurring patterns, so it may demo poorly without seeded fixtures. Heuristic accuracy is easy to oversell.

### 5. Account lifecycle: unlink bank, delete account, password reset (size M to L)
Value: baseline trust and hygiene; users cannot currently remove a linked item or their data. Important for any real-world story, less exciting in a portfolio demo.
Work: `DELETE /api/items/{id}` (call Plaid item remove, cascade rows), `DELETE /api/users/me`, UI in a Settings view. Password reset needs email delivery (new provider, new env vars, new dependency).
Gates: auth code (human), Plaid integration change (approval), env vars and likely dependency for email, possible migration for reset tokens. Highest gate count of the five.
Pushback: split it. Unlink and delete are worthwhile and smaller (M); password reset should be deferred until there is an email provider decision.

Not recommended now: email digests (needs a provider, scheduler, and real addresses, which conflicts with the no-PII sandbox stance) and multi-institution aggregation (largely works already via multiple items; the real gap is UI polish).

## Recommended sequencing
1. Option 3 first as the foundation (queries, indexes, summary endpoint), since budgets and trends both need server-side per-month aggregation.
2. Option 1 (budgets), then Option 2 (history and trends), reusing the same aggregation queries.
3. Options 4 and 5 afterward; do unlink and delete before any password reset work.
Batch the migrations behind one human approval where possible, and get the financial-data approval once for the whole sequence.

## Non-goals
- No implementation, migrations, or code in this change.
- No real money, banks, or PII; sandbox only.

## Acceptance criteria
1. This file exists with Status: draft and ranks exactly 5 options with 3 marked TOP 3.
2. Each option lists size, work items, and human gates.
3. The human picks which options become full specs; none start without that decision.

## Risks
- Every option reads financial data and needs explicit approval under CLAUDE.md. Options 1 to 3 likely need migrations; option 5 touches auth and Plaid.
- Estimates are from reading code and were not validated by a spike.

## Open questions
- Are budgets in scope for sandbox demo users only, or is a single shared category taxonomy (Plaid primary) acceptable?
- Is a CSV export acceptable given the no-PII stance, or is it demo-only?
- Should insight history keep every run or a rolling window (for example 12 months)?
- Do you want transfers and income excluded from all spend totals by default?
- Is password reset wanted at all in a sandbox product?
