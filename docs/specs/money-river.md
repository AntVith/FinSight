# Spec: Money river (animated flow diagram)

- Slug: money-river
- Status: draft

## Problem
The Money flow card shows two bars: in and out. It does not show where money goes after it arrives, or how categories break into merchants. Users have to piece that together from three separate charts.

## User value
One picture answers "where does it all go?": money in flows into categories, and categories split into merchants, with ribbon thickness showing amounts. It is the most visual view in the product.

## Wow moment
The whole month pours across the screen as colored ribbons, and hovering a merchant lights up its path all the way back to your income.

## Scope
- Frontend only. A Sankey diagram built with the Sankey chart already in Recharts, from transactions the dashboard already loads. No backend, API, migration or AI change.
- Lives on a new `/dashboard/explore` tab ("Explore"), added to the desktop tabs and mobile menu. The first of `money-river`, `money-weather` and `time-machine` to ship creates the tab.
- Three columns: sources (income), categories (top 6 by spend, the rest as "Other"), merchants (top 3 per category, the rest as "Everything else").
- Month switcher over months that have data, plus "All time". Default: the newest month with spending.
- "Play" steps through months in order.
- Balancing rule: if income exceeds spend, the surplus flows to a "Left over" node. If spend exceeds income, a "From balances" source covers the difference, so both sides always match.
- Shared data rules: spend is positive-amount outflows; `TRANSFER_IN`, `TRANSFER_OUT` and `LOAN_PAYMENTS` are excluded from both sides; income is inflows in the `INCOME` category; pending is excluded. Spending refunds (other inflows) are not netted in v1.
- Flow math is a pure function in `frontend/src/utils/` with its own tests.

## Non-goals
- No editing, drill-down to the transaction list, or export.
- No removal or change of the existing Money flow card.
- No new dependency and no AI text.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check.
1. Given fake transactions, when the flow builder runs, then for every category node the incoming value equals the sum of its outgoing values, and total sources equal total category values plus "Left over".
2. Given spend greater than income, when built, then a "From balances" source equals the difference; given income greater than spend, a "Left over" node equals the difference.
3. Given 9 spending categories, when built, then 6 named categories and one "Other" appear; given 5 merchants in a category, 3 appear plus "Everything else".
4. Given transfers, loan payments, pending rows and non-income inflows, when built, then none of them appear.
5. Given a month with no spending, when selected, then the empty copy shows and no chart renders.
6. Given the chart, when a node is hovered or focused with the keyboard, then its connected ribbons are highlighted, the rest dim, and a tooltip shows name, amount and share of the month.
7. Given "Play" is pressed, when months exist, then the diagram steps through them in date order every 3 seconds and stops on the newest; "Pause" halts it; with reduced motion there are no transitions.
8. Given a 375px wide screen, when the tab opens, then a ranked list of categories and merchants with amounts replaces the diagram.
9. Given light and dark themes, when viewed, then labels are readable in both (manual).
10. Given loading or a failed transaction load, when the tab renders, then the loading or error state shows.
11. Given the change, when frontend lint, typecheck, test and build run, then all pass with no `any` and no new package.

## UX details
- Heading: "Money river". Subtitle: "Follow your money from income to merchants."
- Controls: month buttons such as "October 2026", "All time", "Play", "Pause".
- Node labels: "Income", "From balances", "Left over", "Other", "Everything else"; category names via `formatCategoryName`.
- Loading: "Charting your river…". Error: "We could not load your transactions. Try again."
- Empty: "No spending in {month}. Pick another month."
- Caption: "Transfers and loan payments are not shown."

## Demo behavior
Loads instantly on the demo account from data already in the browser. Open Explore, press "Play", hover a ribbon: under 30 seconds, no AI cost.

## Size estimate
S (under 1 day).

## Risks
- Human gates: displays financial data already read by the app; confirm whether the financial-data approval gate applies. No migration, dependency, env var, auth or Plaid change.
- Sandbox income may be absent or small, so "From balances" could dominate; check the demo data before shipping and see Open questions.
- Small merchants can make thin, overlapping labels; hide labels below a minimum ribbon height and rely on the tooltip.

## Open questions
- If the demo data has no income, is a single "From balances" source acceptable, or should the diagram start at "Total spent"? Proposed: start at "Total spent" when income is zero.
- Should this eventually replace the Money flow card on Overview? Proposed: keep both.
