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

## Engineering design

### Reused code
- Ledger already in the browser: `frontend/src/views/Dashboard.tsx:119` (`reloadLedger`), passed to views through `DashboardOutletContext` (`Dashboard.tsx:13`). No extra request.
- Spend rule: `isSpendOutflow` and `NON_SPEND_CATEGORIES`, `frontend/src/utils/spendingFromTransactions.ts:7-11`. Plaid sign: `Amount > 0` is money out, `Amount < 0` is money in. API fields are PascalCase (`Amount`, `Date`, `MerchantName`); `Date` is an ISO timestamp, so take `Date.slice(0, 10)` and never build a local `Date` from it.
- Merchant label rule: `MerchantName || Name`, as in `TopMerchantsBreakdown.tsx:28`.
- `formatCategoryName`, `formatCurrency` (`utils/formatters.ts`), `useMediaQuery`, `usePrefersReducedMotion`, palette in `components/SpendingChart/SpendingChart.tsx:9-57`.

### Feasibility
Installed `recharts` is 3.8.1 and ships `Sankey` (`node_modules/recharts/types/chart/Sankey.d.ts`). No new dependency. Constraints found in its source:
- `align="left"` is required. The default `justify` moves every node without outgoing links to the last column, which would put "Left over" among the merchants.
- `sort={false}` keeps our ranked order.
- It has no built-in animation. Draw-in and month transitions are CSS (opacity and stroke dash), keyed by month, and switched off with reduced motion.
- Keyboard focus, dimming and the tooltip are custom: render `node` and `link` with our own components (`tabIndex={0}`, `aria-label`, focus and blur handlers) and draw our own tooltip from component state, so hover and focus behave the same.
- jsdom has no layout, so component tests pass an explicit width; correctness lives in the pure function.

### Architecture (frontend only)
```mermaid
flowchart LR
  ledger[outlet transactionsLedger] --> build[utils/moneyRiver.ts]
  build --> view[MoneyRiver component]
  view -->|md and up| sankey[Recharts Sankey]
  view -->|below md| list[ranked list]
```

```ts
export type RiverNodeKind = 'income' | 'balances' | 'spent' | 'category' | 'merchant' | 'leftover'
export interface RiverNode { id: string; name: string; kind: RiverNodeKind; amount: number }
export interface RiverLink { source: number; target: number; value: number } // indexes into nodes
export interface RiverGraph { nodes: RiverNode[]; links: RiverLink[]; spendTotal: number; incomeTotal: number }
export type RiverPeriod = string | 'all' // 'YYYY-MM'
export const listRiverMonths: (ledger: Transaction[]) => string[]          // months with posted spend or income, oldest first
export const defaultRiverPeriod: (ledger: Transaction[]) => RiverPeriod    // newest month with spend
export const buildRiverGraph: (ledger: Transaction[], period: RiverPeriod) => RiverGraph | null // null: no spend
export const connectedLinkIndexes: (graph: RiverGraph, nodeIndex: number) => Set<number> // full upstream and downstream path
```
Rules the builder fixes:
- Compute in integer cents; zero-value links and nodes are omitted.
- Income is posted rows with `Amount < 0` and `CategoryPrimary === 'INCOME'`.
- Plaid category `OTHER`, an empty category and the overflow beyond the top 6 merge into one "Other" node, so the label never appears twice.
- With two sources, each category and "Left over" is split between them in proportion, with largest-remainder rounding so both sides balance exactly.
- With zero income there is one source named "Total spent" (the proposed answer to the open question). Criterion 2 then applies to income above zero.
- Merchant nodes are per category; "Everything else" may repeat across categories.

### Shared Explore tab (created here, used by money-weather and time-machine)
- Route `explore` next to the other dashboard children in `frontend/src/App.tsx:109`; `views/DashboardExplore.tsx` stacks one component per feature.
- Tab entries in `components/DashboardSubNav/DashboardSubNav.tsx:6` and `components/Navbar/Navbar.tsx:58-60`; page title in `Dashboard.tsx:90`.
- Criterion 10 needs two changes in `Dashboard.tsx`: add `ledgerLoadFailed: boolean` and `onReloadLedger` to the outlet context so Explore can show its error state, and let Explore render its own loading copy instead of the full-page spinner at `Dashboard.tsx:278`. Update `src/test/outlet.tsx`.
- Five tabs plus the Update control must be checked at 768px wide.

### Slices
| Slice | Size | Criteria | Depends | Files | Tests |
|---|---|---|---|---|---|
| X0 Explore tab shell | S | 10, 11 | none | `App.tsx`, `views/DashboardExplore.tsx`, `views/Dashboard.tsx`, `DashboardSubNav.tsx`, `Navbar.tsx`, `test/outlet.tsx` | tab and menu links, title, loading and failed states |
| MR1 flow math | M | 1 to 4 | none | `utils/moneyRiver.ts`, `types/index.ts` | conservation per node, both balancing cases, zero income, top 6 and top 3, exclusions, rounding |
| MR2 view | M | 5 to 9, 11 | X0, MR1 | `components/MoneyRiver/MoneyRiver.tsx`, `utils/chartColors.ts` (moved from SpendingChart), `SpendingChart.tsx`, `DashboardExplore.tsx` | empty month, hover and focus dimming, Play and Pause with fake timers, reduced motion, narrow list |

Manual: criterion 9 (both themes) and a check of the demo data for income.

### Human gates and risks
- Financial data gate: applies. `CLAUDE.md` covers any code that reads financial data, including display-only code, so X0, MR1 and MR2 need approval. No migration, dependency, env var, auth or Plaid change.
- Ribbons from a small sandbox set can be very thin: hide labels below about 12px of height.
