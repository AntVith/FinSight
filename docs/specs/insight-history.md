# Spec: Insight history and month-over-month trends

- Slug: insight-history
- Status: approved

## Problem
Each user has one insight row (UNIQUE on `user_id`) that every run overwrites, so there is no history and no sense of change over time. Category totals in the insight are computed by the model, not the database, so they can be wrong. The model output is parsed strictly, so one malformed response fails the run, and `max_tokens` is 1000.

## User value
A user can see whether spending is up or down versus last month, by category, and browse earlier insights. The AI feature gets a visible payoff and a reason to return.

## Scope
Data model (spec level):
- Drop the per-user UNIQUE on `finsight.insights`; each run appends a row. Add `period_start` and `period_end` (date) so a row states which month it covers. Migration is append-only and idempotent; existing rows are backfilled with the period of their `created_at` month.
- Category totals are not stored per run; they are computed on read from `finsight.transactions`.

Backend:
- SQL query returning spend per `category_primary` per calendar month for a user (outflows only, see Open questions), schema-qualified, context-first.
- The prompt receives these SQL totals for the current and prior month; the model explains them but does not compute them. Returned `top_categories` is overwritten server-side with the SQL values.
- JSON parsing hardened: strip code fences, tolerate leading or trailing prose, validate required fields, retry the Claude call once on parse failure, then store a failed run state without crashing. `max_tokens` raised (proposed 2000).
- Prompt content and model responses are never logged; log only user id, run id, outcome, attempt count and duration.
- Retention: after each successful insert, delete the user's insights beyond the 12 most recent (recommended default, see Open questions).

Proposed API:
- `GET /api/insights` unchanged (latest).
- `GET /api/insights/history?limit=` returns past insights, newest first (id, period_start, period_end, summary, created_at; default limit 12, max 24).
- `GET /api/insights/trends?months=` returns `{ months: [{ month: "YYYY-MM", categories: [{ category_primary, total }], total }] }`, default 6, max 12, zero-filled for missing months.
- Both routes inside the `BearerMiddleware` group; update `backend/openapi.yaml` and README.

Frontend:
- Overview gets a month-over-month trend chart (Recharts grouped bar by category, or line for total) and a past-insights list.
- New types in `src/types/index.ts`; calls only via `src/api/client.ts`; category names via `formatCategoryName`.
- Loading, error and empty states for both new sections; an error in one does not blank the rest of Overview.

## Non-goals
- No budgets, recurring detection, or transaction query changes (separate specs).
- No per-insight editing or deletion by the user.
- No new dependencies, env vars, or Plaid changes.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check.
1. After the migration, two insight generation runs for one test user leave 2 rows in `finsight.insights`. Verified by a Go repository test using fake data.
2. Running the migration twice, and on a DB with existing rows, succeeds; existing rows get non-null `period_start` and `period_end`.
3. The monthly totals SQL, tested against fixture transactions across 3 months, returns the exact expected per-category sums, excludes pending (if so decided) and excluded types, and returns zero for empty months.
4. `GET /api/insights/trends?months=3` for a fixture user returns 3 month entries in ascending order; without a Bearer token it returns 401; `months=0` or `months=99` returns 400 or is clamped as documented.
5. `GET /api/insights/history` returns rows newest first, never another user's rows (test with two fake users), and respects `limit`.
6. The prompt builder, given fixture totals for two months, includes both months' SQL totals; a unit test asserts `top_categories` in the stored insight equals the SQL values even when the mocked model returns different numbers.
7. The parser, given mocked Claude responses (valid JSON, fenced JSON, JSON with prose, truncated JSON), accepts the first three and, for the fourth, retries exactly once; if the retry also fails the run is recorded as failed with no panic. Verified by `go test`.
8. A test captures log output during a run with fake PII-bearing transactions and asserts it contains no prompt text, transaction names, or model response.
9. After a successful run for a user with 12 existing insights, exactly 12 remain and the oldest is gone (repository test).
10. With the dev server and demo seed, Overview shows the trend chart and history list; with the network blocked for the new endpoints, each section shows its own error state and the rest of Overview still renders (manual check).
11. `cd backend && go build ./... && go vet ./... && go test ./...`, `gofmt -l .`, and in `frontend` `npm run lint` and `npm run build` all pass.

## Risks
- Human gate: migration in `backend/db/migrations/` (constraint drop, new columns, backfill). Needs approval first.
- Human gate: reads and aggregates financial data; needs explicit approval under CLAUDE.md. Tests and fixtures use fake data only.
- Human gate: Claude prompt handling changes (new data in the prompt, parsing, retry). Logs must stay free of prompts and PII.
- Retention deletes user rows after each run; a bug could delete too much. Covered by criterion 9.
- Shared with the sibling budgets and recurring-charges specs: all three need one consistent definition of per-month category totals and of how transfers and income are treated. Implement the monthly totals query once and reuse it; if budgets or the transactions work ships first, reuse its query rather than a second one.
- Sandbox data spans little history, so trends look thin; richer fixtures must go through `go run ./cmd/seeddemo` only.
- Retry adds a second Claude call on failure; it runs in the existing goroutine with `context.WithTimeout`, so request latency is unchanged.

## Open questions
- Retention: keep all, or a rolling window? Recommended default: keep the latest 12 per user. Keep-all grows without bound; a short window loses year-over-year context.
- Transfers and income: exclude from spend totals? Recommended default: spend is positive-amount outflows excluding Plaid `TRANSFER_IN`, `TRANSFER_OUT` and `INCOME` primary categories, same rule as budgets.
- Pending transactions: include in totals? Recommended default: exclude, so months do not shift when they post.
- Insight cadence: one row per sync run, or at most one per calendar month? Recommended default: one per sync run, history list shows the latest per month.
- Current partial month: show as "month to date" in the chart? Recommended default: yes, labeled, with prior month shown in full.

## Decisions (human, 2026-12-17)
All open questions are resolved by accepting the recommended defaults above. Cross-spec rule: income and transfers are excluded from spend everywhere; budgets include pending transactions (live pace), insight history excludes them (stable history), via one shared monthly aggregation with an include-pending parameter. Seed data may be extended through `go run ./cmd/seeddemo` only. Migrations and financial-data reads still need explicit approval before implementation.
