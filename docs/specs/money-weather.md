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
