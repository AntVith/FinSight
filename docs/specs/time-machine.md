# Spec: Time machine (what-if simulator)

- Slug: time-machine
- Status: draft

## Problem
Users can see what they spent and set budgets, but cannot see what a change in habits would add up to. "Eat out a bit less" stays abstract.

## User value
Drag a slider per category and watch, live, how much extra would be set aside over the coming months, and when a chosen goal would be reached. It makes small changes feel real and is fun to play with.

## Wow moment
You drag "Food and drink" down by 30 percent and the goal flag slides months closer as you move.

## Scope
- Frontend only, on the Explore tab (`/dashboard/explore`, see `money-river`). Uses transactions the dashboard already loads. No backend, API, migration or AI change.
- Baseline: average monthly spend per category over the trailing 90 days ending at the newest posted transaction. If history is shorter, average over the days available and say so.
- Sliders for the top 5 spending categories, each from 0 to 100 percent reduction in steps of 5.
- Chart: cumulative extra set aside over 12, 24 or 60 months compared with no change. No interest or investment growth.
- Goal: preset amounts ($1,000, $3,000, $10,000) or a custom amount; the chart marks the month it is reached.
- Shared data rules: spend is positive-amount outflows; `INCOME`, `TRANSFER_IN`, `TRANSFER_OUT` and `LOAN_PAYMENTS` are excluded; pending is excluded.
- The math is a pure function in `frontend/src/utils/`. Settings are not saved.

## Non-goals
- No interest, returns, inflation or account balance projection (the Learn calculators cover compounding).
- No saving scenarios, no turning a scenario into a budget.
- No AI commentary or recommendations.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check.
1. Given fake transactions over 90 days, when the baseline is computed, then each category's monthly average equals total divided by 90, times 30.4.
2. Given 45 days of history, then the average uses 45 days and the short history note shows; given under 14 days, the empty state shows.
3. Given a category averaging 300 set to 50 percent, then monthly extra is 150 and the 12 month value is 1,800.
4. Given a goal of 1,000 and monthly extra of 150, then the marker is at month 7; given zero extra, the unreachable copy shows; given a goal beyond the range, the beyond-range copy shows.
5. Given a slider moves, then the figures and chart update without a network request.
6. Given excluded categories and pending rows, then they do not affect the baseline.
7. Given keyboard use, then every slider and control is operable and announces its category and value.
8. Given a custom goal that is zero, negative, non-numeric or above 1,000,000, then an inline message shows and the previous goal stays.
9. Given "Reset", then all sliders return to 0.
10. Given a 375px wide screen, then sliders and chart stack with no horizontal scroll (manual).
11. Given the change, when frontend lint, typecheck, test and build run, then all pass with no `any` and no new package.

## UX details
- Heading: "Time machine". Subtitle: "See what small changes could add up to."
- Slider label: "{category}: spend {percent}% less". Value line: "About {amount} a month today".
- Headline: "Set aside {amount} more in {months} months."
- Range buttons: "1 year", "2 years", "5 years". Goal label: "Goal". Custom option: "Other amount".
- Presets for one tap: "Skip some takeout" (Food and drink 25 percent), "Travel less" (Travel 30 percent); shown only if that category is present.
- Reached: "You would reach {goal} in month {n}." Unreachable: "Move a slider to see when you would reach {goal}." Beyond range: "Not within {months} months. Try a longer range."
- Short history note: "Based on {days} days of data."
- Invalid goal: "Enter an amount between $1 and $1,000,000."
- Empty: "Not enough spending history yet." Loading: "Warming up the time machine…". Error: "We could not load your transactions. Try again."
- Footnote: "A simple estimate from past spending. Not financial advice."

## Demo behavior
Open Explore on the demo account, tap a preset, watch the goal marker move. Instant, no AI cost, nothing saved, so every visitor starts fresh.

## Size estimate
M (about 1 to 2 days).

## Risks
- Human gates: displays financial data already read by the app; confirm whether the financial-data approval gate applies. No migration, dependency, env var, auth or Plaid change.
- Sandbox data has a few large repeated purchases that can dominate averages; review how the demo sliders look before shipping.
- Estimates could be read as promises; keep the footnote and avoid words like "save guaranteed".

## Open questions
- Should the goal have a name and icon (trip, laptop, emergency fund)? Proposed: not in v1.
- Should sliders also allow spending more? Proposed: reductions only.

## Engineering design

### Reused code
- Ledger from `DashboardOutletContext` (`frontend/src/views/Dashboard.tsx:13`); no request on slider moves (criterion 5).
- `isSpendOutflow` (`utils/spendingFromTransactions.ts:10`), Plaid sign (`Amount > 0` is money out), PascalCase fields, `Date.slice(0, 10)`.
- `formatCategoryName`, `formatCurrency`, `usePrefersReducedMotion`, `utils/chartColors.ts` (added by money-river MR2).
- Explore tab and `ledgerLoadFailed` come from money-river slice X0. If time-machine ships first, X0 moves here unchanged.

### Architecture (frontend only)
`ledger -> utils/timeMachine.ts -> components/TimeMachine/TimeMachine.tsx (native range inputs + Recharts LineChart with a ReferenceLine for the goal month)`. Native `<input type="range">` with `aria-valuetext` is preferred over adding more uses of a slider library: keyboard support is built in.

```ts
export interface CategoryBaseline { category: string; monthlyAverage: number }
export interface SpendBaseline { days: number; isShortHistory: boolean; categories: CategoryBaseline[] } // top 5
export const computeBaseline: (ledger: Transaction[]) => SpendBaseline | null   // null under 14 days
export const monthlyExtra: (baseline: SpendBaseline, reductions: Record<string, number>) => number
export const projectSavings: (extraPerMonth: number, months: 12 | 24 | 60) => { month: number; total: number }[]
export type GoalOutcome = { kind: 'reached'; month: number } | { kind: 'unreachable' } | { kind: 'beyond' }
export const goalOutcome: (goal: number, extraPerMonth: number, months: number) => GoalOutcome
export const parseGoal: (raw: string) => number | null                          // 1 to 1,000,000
```
- Window: the 90 calendar days ending at the newest posted transaction date, inclusive. `days = min(90, newest - earliest posted + 1)`. Average = total / days * 30.4.
- Goal month = `ceil(goal / extraPerMonth)`, computed in cents.
- Presets set one slider and are hidden when their category is outside the top 5.

### Slices
| Slice | Size | Criteria | Depends | Files | Tests |
|---|---|---|---|---|---|
| TM1 math | S | 1 to 4, 6, 8 | none | `utils/timeMachine.ts`, `types/index.ts` | 90 and 45 day windows, under 14 days, 300 at 50 percent, goal month 7, zero extra, beyond range, invalid goals, exclusions |
| TM2 view | M | 5, 7, 9, 10, 11 | X0, TM1 | `components/TimeMachine/TimeMachine.tsx`, `views/DashboardExplore.tsx` | slider updates figures with no request, keyboard and value text, Reset, invalid goal keeps previous, empty, loading, error |

### Human gates and risks
- Financial data gate: applies (display-only reads are covered by `CLAUDE.md`). No migration, dependency, env var, auth or Plaid change.
- "The goal flag slides" is a `ReferenceLine` re-render; smooth motion needs chart animation, which is off with reduced motion. Check it does not restart on every slider tick.
- A goal reached beyond the chart range has no marker; only the copy changes.
