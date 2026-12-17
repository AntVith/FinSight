# Spec: Monthly budgets with drift warnings

- Slug: budgets
- Status: approved

## Problem
FinSight only reports past spending. Users cannot set a target for a category or learn mid-month that they are on pace to exceed it. Category totals today are derived client-side or by the model, so there is no trusted per-month, per-category spend figure to compare against a limit.

## User value
A user sets a monthly limit per Plaid primary category and sees spent, remaining, and a pace warning ("on pace to overspend") on a new Budgets tab, turning the dashboard from a report into a planning tool.

## Scope
- Data model (spec level): table `finsight.budgets` with id, user_id (FK to `finsight.users`, cascade), category_primary, monthly_limit (numeric 12,2, greater than 0), created_at, updated_at; unique on (user_id, category_primary).
- API (all inside the bearer-protected group, JSON, documented in `backend/openapi.yaml`):
  - `GET /api/budgets?month=YYYY-MM` (month defaults to current UTC month). Response: `{ month, unbudgeted_spent, budgets: [{ category_primary, monthly_limit, spent, remaining, percent_used, projected_spend, status }] }`. `status` is `ok`, `warning` (projected over limit, not yet over) or `over` (spent over limit).
  - `PUT /api/budgets/{category_primary}` body `{ monthly_limit }`; creates or updates; returns the budget row. 400 on non-positive or non-numeric limit, or malformed category.
  - `DELETE /api/budgets/{category_primary}`; 204; 404 if absent.
- Spend rule: SQL sum of outflow transactions per category for the month, for the authenticated user only, excluding income and transfers (list in Open questions). `projected_spend = spent / days_elapsed * days_in_month` for the current month; equal to `spent` for past months.
- Frontend: Budgets tab in the dashboard, progress bars (Tailwind), set/edit/remove limit form, loading and error states, types in `src/types/index.ts`, category names via `formatCategoryName`, HTTP via `src/api/client.ts`.
- README and openapi updated.

## Non-goals
- No Claude or insight prompt changes in v1.
- No rollover, per-account budgets, custom categories, notifications, or email alerts.
- No changes to Plaid code, sync, or token handling.
- No CSV import.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check.
1. `cd backend && go test ./... 2>&1 | tail -20` passes, including new tests for the spend query using fake fixtures: outflow sums per category, income and transfer rows excluded, other users' rows excluded, month boundaries respected.
2. `PUT /api/budgets/FOOD_AND_DRINK` with `{"monthly_limit": 400}` returns 200; repeating it with 500 updates rather than duplicates (one row per user and category, checked by `GET`).
3. `PUT` with `0`, a negative value, or a string returns 400 with a JSON error; no row is written.
4. Calling any budgets route without a bearer token returns 401; user A cannot read, change, or delete user B's budgets (test with two users).
5. `GET /api/budgets?month=2026-11` returns `spent` equal to a hand-computed sum of the seeded fake transactions for that category and month; `month=bad` returns 400.
6. For the current month, a category with spent 100, limit 300, day 10 of 30 returns `projected_spend` 300 and the `status` defined by the boundary rule chosen in Open questions; spent above limit returns `over`. Covered by a unit test with an injected clock.
7. `DELETE` returns 204, then `GET` omits the budget; deleting again returns 404.
8. The new migration (next number after 003) is idempotent: booting the app twice against a fresh database succeeds, and `finsight.budgets` exists with the unique constraint.
9. `cd backend && go build ./... && gofmt -l . && go vet ./...` prints no errors; `cd frontend && npx tsc -b && npm run lint` and `npm run build` pass.
10. Manual: after `go run ./cmd/seeddemo`, the Budgets tab shows a progress bar per set category, a warning style for a projected overrun, an empty state with no budgets, a loading state, and an error state when the API is stopped.
11. `backend/openapi.yaml` lists the three routes with schemas; the new handlers contain no log calls that include request bodies, tokens, or transaction details (grep check).

## Risks
- Human gates: migration (new `finsight.budgets` table; the number may collide with sibling specs, so sequence migrations before merging); explicit approval to read and aggregate financial data (CLAUDE.md Plaid and financial-data gate). No new dependencies, env vars, auth code, or deploy config expected.
- Sign convention: Plaid positive amount is outflow; the query must be tested against it or totals invert.
- Shared concern with `insight-history` and `recurring-charges`: all need the same per-month, per-category totals and one decision on excluding transfers and income. Build one shared SQL aggregation in the repository layer rather than three variants, and agree on pending handling and UTC month boundaries.
- Sandbox data has little history; the demo may need richer fixtures via `cmd/seeddemo` only.
- The roadmap suggested server-side aggregation first; this spec adds only the aggregation it needs.

## Open questions
- Exclude transfers and income from spend? Recommended default: yes, exclude `INCOME`, `TRANSFER_IN`, `TRANSFER_OUT`, and `LOAN_PAYMENTS`; document the list.
- Include pending transactions in spent? Recommended default: yes, so warnings are timely.
- Warning threshold: projected over limit, or a fixed percent used (for example 80)? Recommended default: projected over limit, suppressed in the first 3 days of the month as too noisy.
- Month boundaries: UTC or user timezone? Recommended default: UTC (no timezone stored today).
- Budget keyed by Plaid primary category only, or also detailed? Recommended default: primary only.
- Show an "unbudgeted spend" line? Recommended default: yes, via the `unbudgeted_spent` field.

## Decisions (human, 2026-12-17)
All open questions are resolved by accepting the recommended defaults above. Cross-spec rule: income and transfers are excluded from spend everywhere; budgets include pending transactions (live pace), insight history excludes them (stable history), via one shared monthly aggregation with an include-pending parameter. Seed data may be extended through `go run ./cmd/seeddemo` only. Migrations and financial-data reads still need explicit approval before implementation.
