# Spec: Money weather (30 day forecast)

- Slug: money-weather
- Status: draft

## Problem
Everything in FinSight looks backwards. A user cannot see what is likely to hit their account in the next few weeks, even though many charges repeat on a regular rhythm.

## User value
A calendar shows the next 30 days like a weather forecast: calm days, cloudy days, and storm days when several or large charges are expected. It makes repeating charges visible at a glance and gives a reason to plan ahead.

## Wow moment
Your next month appears as a weather map, and you spot the storm coming on the 14th before it happens.

## Relationship to existing specs
This builds on the approved but not yet built `recurring-charges` spec. It reuses that detection engine and its rules, and goes further by projecting charges onto future dates and presenting them as a forecast. It does not include the Subscriptions card from that spec; if both are built, the engine is written once.

## Scope
- Detection engine in `backend/internal/` per `recurring-charges`, computed on read. One addition for short histories: a merchant seen exactly twice about a month apart is shown as "possible" rather than "likely".
- New protected endpoint `GET /api/forecast` returning the start date, 30 days, each with expected items (merchant, amount, certainty) and a level (`clear`, `cloudy`, `storm`). Update `backend/openapi.yaml` and `README.md`.
- The window starts the day after the newest posted transaction, not today, so demo data stays meaningful. The start date is shown.
- Levels: `clear` has no expected charges; `storm` has 3 or more, or a day total at least 3 times the median non-zero day total in the window; `cloudy` is everything else.
- Frontend: forecast section on the Explore tab (`/dashboard/explore`, see `money-river`) with calendar grid, day detail panel, and a headline total.
- No Claude calls and no Plaid changes.

## Non-goals
- No balance prediction, overdraft warnings, reminders or notifications.
- No manual add, edit or dismiss of predicted charges.
- No use of Plaid's recurring product.
- No prediction of non-repeating spending.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check.
1. Given a monthly charge with 3 occurrences, when the forecast runs, then its next date falls on the expected day within the window with certainty "likely".
2. Given exactly 2 occurrences 28 to 34 days apart, then it appears as "possible"; given 1 occurrence, it does not appear.
3. Given a weekly charge, when the window is 30 days, then every expected weekly date in the window has an item.
4. Given pending rows, inflows, income or transfer categories, then none are forecast (same rules as `recurring-charges`).
5. Given a day with 3 items, or a day total at least 3 times the median non-zero day total, then its level is `storm`; given no items, `clear`; otherwise `cloudy`.
6. Given newest posted transaction date D, then day 1 is D plus 1, regardless of the current date (injected clock test).
7. Given two fake users, then each receives only their own forecast; without a token the response is 401.
8. Given 5,000 fake transactions, then the endpoint responds in under 1 second.
9. Given a day is clicked or chosen with the keyboard, then the panel lists its items with amounts and certainty, and each day has a text label for its level so color and icon are not the only signal.
10. Given loading, error, or no repeating charges, then the matching copy shows.
11. Given the demo seed, then at least 3 predicted items appear in the window (manual).
12. Given the change, when the verified backend and frontend commands run, then all pass.

## UX details
- Heading: "Money weather". Subtitle: "Likely charges for the 30 days after {date}."
- Headline: "About {total} expected across {count} charges."
- Day labels: "Clear", "Cloudy", "Storm". Certainty: "Likely", "Possible". Legend shown under the grid.
- Panel empty day: "Nothing expected."
- Loading: "Reading the skies…". Error: "We could not load your forecast. Try again."
- No repeats: "Not enough history to forecast yet. Check back after a few more weeks of data."
- Footnote: "Estimates based on past charges. Actual charges may differ. Not financial advice."
- Narrow screens show a day list instead of a grid. Icons are inline SVG.

## Demo behavior
Open Explore on the demo account: the calendar renders at once, the next storm is highlighted and preselected. No AI cost.

## Size estimate
L (about 3 days), or M if `recurring-charges` detection is built first.

## Risks
- Human gates: reads financial data (explicit approval required). No migration, dependency, env var, auth or Plaid change expected.
- Sandbox history is short (assumed about 90 days, unconfirmed); weekly and monthly repeats may be few or suspiciously regular. Verify criterion 11 early. Any seed change goes through `go run ./cmd/seeddemo` only.
- Heuristics can be wrong; the certainty labels and footnote must stay.

## Open questions
- Should the two-occurrence "possible" tier be allowed? It departs from the approved detection minimum. Proposed: yes, for the forecast only.
- Should expected income days (paychecks) appear as sunny days? Proposed: not in v1.

## Engineering design

### Reused code
- Handler pattern `backend/api/budgets_handlers.go` (`getBudgetsHandler`), route group `backend/api/http.go:90-101`, `writeJSON` at `http.go:171`, injected-clock style of `internal/budgets`.
- `repository.Transaction` (`db/repository/transactions.go`). Plaid sign: positive amount is money out.
- Frontend: `api/client.ts`, hook shape of `hooks/useBudgetSummary.ts`, Explore tab from money-river X0.
- Not reused as is: `NonSpendCategories` (`db/repository/spend.go:16`) includes `LOAN_PAYMENTS`, which recurring detection keeps. Recurring uses its own list `{INCOME, TRANSFER_IN, TRANSFER_OUT}`; update the comment at `spend.go:13-15` to say so.

### Architecture
```mermaid
flowchart LR
  repo[repository.ListPostedSince] --> detect[internal/recurring Detect]
  detect --> forecast[internal/recurring Forecast]
  forecast --> api[GET /api/forecast] --> hook[useForecast] --> card[MoneyWeather]
```
- `repository`: `NewestPostedDate(ctx, userID) (time.Time, bool, error)` and `ListPostedSince(ctx, userID, since) ([]Transaction, error)`, both filtered by `user_id`. `since` is 13 months before the newest posted date. No migration.
- `internal/recurring` (pure, constants in one file):
```go
func Detect(rows []repository.Transaction, newest time.Time) []Series
func Forecast(series []Series, newest time.Time, days int) Result
type Series struct { Merchant, CategoryPrimary string; Cadence Cadence; TypicalAmount float64; Occurrences int; LastDate time.Time; AmountVaries bool; Certainty Certainty }
```
- Detection follows the `recurring-charges` heuristics. Definitions to fix in tests: amount variance is the largest deviation from the median (within 10 percent fixed, within 35 percent varies, otherwise rejected). "Possible" is exactly 2 occurrences 28 to 34 days apart and appears only in the forecast.
- Projection: weekly and biweekly add 7 and 14 days; monthly, quarterly and annual add calendar months from the last date, keeping its day of month and clamping at month end. Dates before day 1 are rolled forward.
- Levels: median over non-zero day totals in the window; `storm` if 3 or more items or day total at least 3 times the median.

### API contract
`GET /api/forecast` (bearer), no parameters. 200:
```json
{ "status": "ready", "start_date": "YYYY-MM-DD", "total": 0.0, "count": 0,
  "days": [ { "date": "YYYY-MM-DD", "level": "clear", "total": 0.0,
              "items": [ { "merchant": "string", "category_primary": "string", "amount": 0.0, "certainty": "likely", "amount_varies": false } ] } ] }
```
`status` is `ready` or `not_enough_history` (then `days` is empty). `days` has 30 entries when ready. Errors: 401, 500 with the standard `{ "error" }`. TS types `Forecast`, `ForecastDay`, `ForecastItem`, `WeatherLevel`, `Certainty` mirror it.

### Frontend
`components/MoneyWeather/MoneyWeather.tsx` with `hooks/useForecast.ts`: 7 column grid from md up, day list below, detail panel, first storm preselected (else first day with items), inline SVG icons plus text labels.

### Slices
| Slice | Size | Criteria | Depends | Files | Tests |
|---|---|---|---|---|---|
| MW1 detection | M | 2, 4 (and recurring 1 to 5) | none | `internal/recurring/detect.go`, `db/repository/recurring.go`, `db/repository/spend.go` (comment) | each cadence, two-occurrence tier, variance, inactive, exclusions; sqlmock query test |
| MW2 forecast and endpoint | M | 1, 3, 5 to 8 | MW1 | `internal/recurring/forecast.go`, `api/forecast_handlers.go`, `api/http.go`, `openapi.yaml`, `README.md` | next date, weekly fill, month-end clamp, levels, fixed newest date, two-user isolation, 401, 5,000 row timed test |
| MW3 view | M | 9 to 12 | MW2, X0 | `types/index.ts`, `api/client.ts`, `hooks/useForecast.ts`, `components/MoneyWeather/MoneyWeather.tsx`, `DashboardExplore.tsx` | msw: ready, loading, error, not enough history; keyboard selection; narrow list |

### Human gates, risks and pushback
- Financial data gate: approval needed for MW1 to MW3. No Claude, migration, dependency, env var, auth or Plaid change.
- Performance: one indexed-by-user read plus linear grouping; well inside 1 second at 5,000 rows.
- Feasibility of criterion 11 is the main risk: it is unconfirmed that sandbox data holds 3 predicted items. Check in MW1 against a fresh `cmd/seeddemo` sandbox link before building the view. `cmd/seeddemo` pulls Plaid sandbox data and does not author transactions, so producing repeats may need a custom sandbox user, which is Plaid integration work and needs its own approval. Do not write fake rows to a live database.
- "Size M if detection is built first" holds; detection is not built today, so plan for L.
