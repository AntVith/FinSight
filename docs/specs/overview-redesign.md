# Spec: Overview redesign

- Slug: overview-redesign
- Status: draft
- Mockups (open in a browser): `docs/specs/mockups/overview-redesign/` : `overview.html` (1280), `overview-mobile.html` (390), `overview-empty.html`, `overview-loading.html`, `overview-over-budget.html`. Index: `docs/specs/mockups/README.md`.
- Supersedes the Overview half of `docs/specs/landing-overview-redesign.md`. Landing is `docs/specs/landing-redesign.md`.

## Problem
The Overview has no net worth view and no budgets, though budgets now exist (`DashboardBudgets.tsx`, `GET /api/budgets`). The "Spending by month" chart (`InsightTrendChart`) is a grouped bar chart with five saturated colors per month, an oversized legend, empty months, and an inconsistent "Dec (month to date)" tick. Insights sit in a sticky side column away from the numbers they explain.

## Goal
One screen answers: how much am I worth, am I on track this month, and what changed. Same clean quality bar as the landing: large numbers, restrained color, generous space.

## Audience
Signed-in users, including a first-time user with no linked account.

## Design principles
1. Numbers first: 32px KPI values, a 48px net worth value.
2. One accent blue. Color beyond blue is reserved for budget status (amber warn, red over, green on track), always paired with a text label.
3. One series, one idea per chart; no legends with more than three entries.
4. Every card has designed loading, empty, and error states.
5. Cards are white, 20px radius, on a light gray page; no heavy borders.

## Layout (top to bottom)
1. **Header**: "Overview" and "Updated today at 9:41 AM". The "Sandbox data" suffix is dropped.
2. **KPI strip** (4): Cash, Spent this month (with "on pace" projection), Left in budgets (with days left), Credit owed. Replaces or restyles `FinancialSummary`. "Left in budgets" turns red with "N categories over" when over.
3. **Net worth** (full width): large value, delta over the range, "Estimated" pill, 3M / 6M / 1Y segmented control, one accent line with soft fill and an end-point marker, one-line caveat.
4. **Budgets** and **Spending by month** side by side (stacked below 1024px).
   - Budgets: total used of total limit with a month-elapsed marker on each bar; up to four lines sorted over, warning, ok then by percent used; status chip text ("On track", "On pace to go over", "Over by $12"); spent / limit; projected month end on warning lines; "Manage budgets" link; "Not in a budget" total from `unbudgeted_spent`. Over lines get a soft red tint. Empty: "Set a monthly limit to see how you are pacing." with a button to Budgets.
   - Spending by month: see below.
5. **Insights** (full width): one summary sentence, up to three flagged items with a dot and bold lead phrase, advice disclaimer.
6. Below, unchanged for now: category donut, top merchants, money flow, insight history. The old insight trend card is replaced by item 4.

Over-budget state (see `overview-over-budget.html`): when any budget is over, a quiet banner under the KPIs reads "2 budgets are over." with the names and "Review budgets". Hidden when none are over.

## Spending by month redesign
- One bar per month, total settled spend, single blue family: pale blue for past months, solid blue for the current month. No per-category colors, no `Legend`; a three-item inline key (Past months, December so far, On pace).
- Current month: solid bar for spend so far plus a dashed outline to the projected month end (`spent / days_elapsed * days_in_month`, same formula as budgets) labeled "on pace $3.6k".
- X ticks are plain month names; the current month is bold blue.
- Leading months with zero spend are dropped (keep at least 3). Interior zero months show a flat baseline and "$0".
- Compact value labels above bars ($3.1k); tooltip has exact dollars.
- Drill-in: clicking or pressing Enter or Space on a bar selects the month (default: current). Below, top 4 categories as horizontal bars plus "Everything else", from `GET /api/insights/trends` (`months[].categories`).
- Stays on Recharts (`BarChart`, one `Bar`, `Cell`, `ReferenceLine` or custom label); no new dependency.
- Keep existing loading, error, and empty copy and the settled-only note.

## States (mockups)
- Empty, no account: headline "Connect an account to see your money here." with a primary button and a "look around with the demo" line; muted zero KPIs; ghost net worth and budgets cards.
- Loading: skeleton shapes matching every card, `role="status"`, shimmer disabled under reduced motion.
- Error: per-card message with `role="alert"` and a retry; other cards still render.
- Mobile 390: single column, 2x2 KPIs, range control full width, drill-in list below the chart.

## Data needs
| Need | Source | Status |
| --- | --- | --- |
| Budgets, spent, projected, status, unbudgeted | `GET /api/budgets?month=` | Exists |
| Monthly totals and category split | `GET /api/insights/trends?months=` | Exists (last month is month to date) |
| Balances per account | `GET /api/accounts` | Exists |
| Insight summary and flags | `GET /api/insights` | Exists |
| Net worth history | none | Does not exist |

### Net worth history
Migrations 001 to 005 hold no balance history; `finsight.accounts` keeps only the current `balance_current`. Options:
- **A (recommended v1): derive from transactions.** Start from today's assets minus liabilities (depository and investment minus credit and loan) and walk back month by month reversing each transaction on its account. No migration. A frontend util beside `spendingFromTransactions`, or a server route needing an `openapi.yaml` update. Labeled "Estimated"; inaccurate for investments and loan interest; only reaches back to the earliest synced transaction. Engineering must confirm transactions carry an account reference and the sign convention.
- **B: snapshot table** `finsight.balance_snapshots`, written on each sync, with `seeddemo` backfill. Accurate going forward; empty on day one. **DB migration, human gate.**
- **C:** A now, B later.
Criteria below assume A.

## Scope
- `DashboardOverview.tsx`, new Net worth and Budgets cards, restyled KPI strip, full-width Insights, new `InsightTrendChart` visuals, per-card states, tests.
- Shared types only in `src/types/index.ts`; HTTP only via `src/api/client.ts`; Tailwind and Recharts only.

## Non-goals
- No migration, route, or dependency unless the human picks B or a server-side A.
- No changes to auth, Plaid Link, or deploy config.
- No redesign of Transactions, Accounts, Budgets pages (see extras).

## Acceptance criteria
1. Given a signed-in user with data, when Overview renders, then DOM order is header, KPI strip, Net worth, Budgets and Spending by month (side by side at 1024px and wider), Insights.
2. Given budgets, then the Budgets card shows total used and limit, a month-elapsed marker, at most 4 lines sorted over, warning, ok, each with a text status, projected month end on warning lines, and `unbudgeted_spent`.
3. Given zero budgets, then the empty state with a link to Budgets shows; given a 500, then a `role="alert"` message shows and the rest still renders.
4. Given any budget is over, then the banner and red "Left in budgets" KPI show; given none, neither shows.
5. Given accounts and transactions, then net worth equals assets minus liabilities from `balance_current`, the delta equals current minus the first point of the range, and the card says "Estimated". Unit tests cover the util (depository only, depository plus credit, no transactions).
6. Given fewer than 2 months of history, then the card shows the value and "Not enough history yet" instead of a line.
7. Given the range control, then 3M, 6M, 1Y change the plotted points and are keyboard operable.
8. Given trends data, then Spending by month has one series, pale past bars, a solid current bar with a dashed projection, plain month ticks, and no Recharts `Legend`.
9. Given leading zero months, then they are omitted, keeping at least 3 months when available.
10. Given a bar is clicked or focused and Enter or Space pressed, then the category list updates to that month, shows top 4 plus "Everything else" summing to the month total, and the current month is default.
11. Given no linked account, then the empty hero with a Connect button shows; given loading, the skeleton shows with `role="status"`.
12. Given 390 wide, then there is no horizontal scroll and layout matches the mobile mockup.
13. Given dark mode, then all cards stay readable (screenshots attached).
14. Given the repo, when `cd frontend && npx tsc -b && npm run lint && npm run build` and tests run, then all pass with no `package.json` changes, no `fetch`, `axios.create`, `any`, or `localStorage`.

## How to verify visually
Agents run the real frontend with Playwright and mocked `/api` responses (sandbox fixtures) and attach screenshots. Do not design the harness here; capture:
- Fixtures: normal; no accounts (empty); budgets empty; one budget over; two over; trends with leading zero months; trends with zero interior month; fewer than 2 months of history; slow response (skeleton); 500 on each of budgets, trends, accounts, insights separately.
- Viewports: 1280x800, 1024x768, 390x844; light and dark.
- Interactions: each range (3M, 6M, 1Y); select a different month bar by click and by keyboard; hover tooltip on one bar.
- Checks: no horizontal overflow, no console errors, no unmocked request.

## Risks
- Human gates: net worth snapshots (migration) under B or C; none under A. No new dependency, env var, or auth change.
- Derived net worth can be wrong or flat with investments, loans, or short history; mitigated by the "Estimated" label, caveat line, and empty-history state.
- More parallel requests on one page; each card handles its own loading and error.
- Existing tests for Overview and the trend chart need rewriting.

## Open questions for the human
1. Net worth source (gate): A derive (recommended, labeled Estimated), B snapshots via migration, or C both? Recommended: A now, B as its own spec later.
2. Net worth derivation location: frontend util (recommended v1) or a `GET /api/networth` route?
3. Show the over-budget banner? Recommended: yes, only when something is over.
4. Keep the lower sections (donut, merchants, money flow, history) as is for now, or fold them into a "Details" tab? Recommended: as is.
5. Drop the "Sandbox data" suffix in the header? Recommended: yes, matching the landing.

## Recommended extras
Each can be accepted or dropped on its own.
- **Mobile bottom tab bar** replacing the top nav links below 640px (shown in `overview-mobile.html`). Rationale: reachability and an app-like feel.
- **Transactions polish**: sticky search, category chips, grouped by day with day totals. Rationale: the landing promises search; the page should feel as good as the promise.
- **Accounts cards**: institution header, balance in large type, sync status. Rationale: consistent with Overview scale.
- **Budgets page progress rings and quick-add** ("Add budget" from a category in Overview). Rationale: shortens the path from insight to action.
- **Connect page**: step-by-step first run (Connect, Sync, Set a budget) with progress. Rationale: gets new users to a populated Overview.
- **Notifications for over-budget** (roadmap, not built; not advertised). Rationale: natural next feature after the banner.
