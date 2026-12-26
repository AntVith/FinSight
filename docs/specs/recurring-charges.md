# Spec: Recurring charge and subscription detection

- Slug: recurring-charges
- Status: approved

## Problem
FinSight shows spend by category and merchant but never says which charges repeat. Users cannot see what they pay each month in subscriptions or which charges are fixed versus discretionary. The transactions needed to answer this are already synced.

## User value
A Subscriptions card on Overview: "You pay about $X a month across N recurring charges", with each merchant, cadence, typical amount and next expected date. This is tangible and needs no user input.

## Scope
Scope decision: detection is computed on read from existing synced transactions. It does not use Plaid's recurring product, so there is no Plaid integration change, no new Plaid calls and no migration. If the human prefers Plaid's recurring endpoints, that is a separate gated spec; I do not recommend it (sandbox coverage unconfirmed, and it adds an integration to approve).
- Domain logic in `backend/internal/` (pure function over a transaction slice, unit-testable), a thin handler in `backend/api/`, route inside the `BearerMiddleware` group, `backend/openapi.yaml` updated.
- Proposed API: `GET /api/recurring` returns `{ "monthly_total": number, "currency": string, "items": [ { "merchant": string, "category_primary": string, "cadence": "weekly" | "biweekly" | "monthly" | "quarterly" | "annual", "typical_amount": number, "monthly_equivalent": number, "occurrences": number, "last_date": "YYYY-MM-DD", "next_expected_date": "YYYY-MM-DD", "amount_varies": boolean } ] }`. Items sorted by `monthly_equivalent` descending. The repository adds a read-only query of the user's posted outflow transactions for the last 13 months.
- Detection heuristics (v1, constants in one place):
  - Candidates: posted (not pending) outflows (Plaid amount > 0). Exclude transfer and income categories (Plaid primary `TRANSFER_IN`, `TRANSFER_OUT`, `LOAN_PAYMENTS` kept as recurring, `INCOME` excluded).
  - Grouping: key is `merchant_name` when present, else the normalized `name` (lowercased, digits and punctuation stripped).
  - Minimum occurrences: 3 for weekly to monthly, 2 for quarterly and annual (annual needs the 13 month window).
  - Cadence: median gap in days within tolerance of 7 (+/-1), 14 (+/-2), 30 (+/-4), 91 (+/-7), 365 (+/-10); at least 75 percent of gaps must fall in tolerance.
  - Amount variance: median amount within +/-10 percent for a fixed charge; up to +/-35 percent is still listed with `amount_varies: true` (utilities); beyond that, rejected.
  - Active only: last occurrence within 1.5 cadence periods of the newest synced transaction date, otherwise treated as cancelled and omitted.
- Frontend: `src/views` Overview gets a `Subscriptions` component (`src/components/Subscriptions/Subscriptions.tsx`) with loading, error and empty states; types in `src/types/index.ts`; call through `src/api/client.ts`.
- Demo: sandbox data is synthetic and likely has few true repeats. Seeding stays `go run ./cmd/seeddemo` only. If it cannot produce at least 3 repeating merchants, extend that command (not a live DB) in a follow-up change inside this feature; confirm during implementation.

## Non-goals
- No cancel, alert, reminder or "negotiate" actions; read-only.
- No persistence, user overrides ("not a subscription") or manual adds in v1.
- No Claude or insight prompt changes; no trend or price-change history.
- No currency conversion; single currency per response.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check.
1. Unit test (fake data): 4 monthly charges of the same merchant at the same amount, gaps 29 to 31 days, yield one item with cadence `monthly`. Run `cd backend && go test ./internal/...`.
2. Unit test: 2 monthly occurrences yield no item; 2 annual-gap occurrences (360 to 370 days) yield one `annual` item.
3. Unit test: amounts varying 20 percent yield an item with `amount_varies: true`; 50 percent yields none.
4. Unit test: pending rows, inflows, and transfer or income categories are never detected.
5. Unit test: a merchant whose last charge is older than 1.5 periods before the newest transaction is omitted.
6. Unit test: `monthly_equivalent` is amount for monthly, amount x 52/12 for weekly, amount/12 for annual; `monthly_total` equals the sum across items, rounded to cents.
7. `GET /api/recurring` without a token returns 401; with a token returns 200 and only that user's data (handler test with two fake users).
8. `GET /api/recurring` responds under 1 second for 5,000 transactions (benchmark or timed test).
9. `backend/openapi.yaml` documents the route and schema; `cd backend && go build ./... && gofmt -l . && go vet ./...` print no errors.
10. Manual: with the demo seed, Overview shows the Subscriptions card with at least 3 items and a monthly total matching the sum of rows; empty and error states render when forced (empty account, stopped backend).
11. `cd frontend && npm run lint && npx tsc -b` pass; no `fetch`, no new dependency, no `any`.
12. No logs, ledger entry or PR text include merchant names, amounts or transaction details from real data.

## Risks
- Human gates: reads financial data (CLAUDE.md approval required before implementation). No migration, dependency, env var, auth or deploy-config change expected; if persistence is later added, that is a migration gate. Not touching Plaid code, tokens or `usePlaidLink`.
- Sandbox data may demo poorly; seed changes may be needed and must go through `cmd/seeddemo`.
- Heuristics can misfire (two gym visits, price changes, merchant name drift); copy should say "looks recurring", not guarantee.
- Shared with sibling budgets and insight-history specs: all need one agreed treatment of transfers and income (exclusion list above should be reused, not forked) and the Plaid sign convention. Also `GET /api/transactions` has no pagination today; this spec reads in the backend with its own bounded query so it does not depend on the sibling pagination work, but should reuse a shared per-user transaction query if one lands first.
- The 13 month window loads up to a year of rows per request; acceptable now, revisit with caching if volumes grow.

## Open questions
- Should users be able to dismiss a false positive? Recommended default: no in v1 (needs persistence and a migration); add later if false positives are common.
- Should variable bills (utilities, `amount_varies`) count in the monthly total? Recommended default: yes, using the median, with a visible "varies" badge.
- Should loan and rent payments appear? Recommended default: yes, labelled by category; they are real recurring outflows.
- Should the card also appear as its own tab? Recommended default: Overview card only, with a "show all" expand.

## Decisions (human, 2026-12-17)
All open questions are resolved by accepting the recommended defaults above. Cross-spec rule: income and transfers are excluded from spend everywhere; budgets include pending transactions (live pace), insight history excludes them (stable history), via one shared monthly aggregation with an include-pending parameter. Seed data may be extended through `go run ./cmd/seeddemo` only. Migrations and financial-data reads still need explicit approval before implementation.

## Engineering design
- The detection engine is designed and sliced in `money-weather.md` (slice MW1) and is built once. This spec's own endpoint and Subscriptions card are not part of the current five-feature set; if scheduled, they add a thin `GET /api/recurring` handler and a card on top of MW1 (size M).
- Note for that work: the API shape above includes `currency`, but transactions carry no currency column. Either return a constant `USD` or derive it from accounts; no migration.
