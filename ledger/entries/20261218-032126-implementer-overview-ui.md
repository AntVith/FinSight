# impl: overview-ui

- Role: impl
- Task: Slice C step 2, Overview UI (check-in card with alert row, KPIs, net worth, budgets, spending by month, insights block) plus round-1 EM and product feedback on step 1 logic
- Branch: agent/overview-redesign (start SHA fe44e55)
- Commit SHA(s): e81d777 b319e00 ac4f041 3c4d051 0f5e1c4 855153b aaaebd8 b43c17a 7383479 
- Status: done (shots exit 1 only from the known 390 tab-strip overflow owned by another worktree)

## Files changed
```
 frontend/e2e-visual/scenarios.mjs                  |  76 +++++-
 .../components/BudgetsCard/BudgetsCard.test.tsx    |  85 +++++++
 .../src/components/BudgetsCard/BudgetsCard.tsx     | 154 ++++++++++++
 .../components/CheckInCard/CheckInCard.test.tsx    | 111 +++++++++
 .../src/components/CheckInCard/CheckInCard.tsx     | 232 ++++++++++++++++++
 .../InsightTrendChart/InsightTrendChart.tsx        | 152 ------------
 .../components/NetWorthCard/NetWorthCard.test.tsx  |  65 +++++
 .../src/components/NetWorthCard/NetWorthCard.tsx   | 149 +++++++++++
 .../src/components/OverviewCard/OverviewCard.tsx   |  28 +++
 .../OverviewKpiStrip/OverviewKpiStrip.test.tsx     |  51 ++++
 .../OverviewKpiStrip/OverviewKpiStrip.tsx          |  82 +++++++
 .../SpendingByMonthCard.test.tsx                   | 132 ++++++++++
 .../SpendingByMonthCard/SpendingByMonthCard.tsx    | 271 +++++++++++++++++++++
 frontend/src/hooks/useBudgetSummary.ts             |  47 ++++
 frontend/src/hooks/useLastVisit.test.tsx           |  40 ++-
 frontend/src/hooks/useLastVisit.ts                 |  33 ++-
 frontend/src/types/index.ts                        |  29 +++
 frontend/src/utils/checkIn.test.ts                 |  46 +++-
 frontend/src/utils/checkIn.ts                      |  21 +-
 frontend/src/utils/netWorth.test.ts                |  18 ++
 frontend/src/utils/netWorth.ts                     |   1 +
 frontend/src/utils/overviewMetrics.test.ts         |  91 +++++++
 frontend/src/utils/overviewMetrics.ts              |  78 ++++++
 frontend/src/utils/spendingByMonth.test.ts         |  59 +++++
 frontend/src/utils/spendingByMonth.ts              |  65 +++++
 frontend/src/utils/spendingFromTransactions.ts     |  22 +-
 frontend/src/views/Dashboard.test.tsx              |   8 +-
 frontend/src/views/DashboardOverview.test.tsx      | 108 +++++++-
 frontend/src/views/DashboardOverview.tsx           | 139 +++++++----
 29 files changed, 2155 insertions(+), 238 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (49 files, 329 tests)
cd frontend && npm run build -> pass
cd frontend && npm run shots -- --port 5251 -> exit 1: only "horizontal overflow" at 390, on every page including untouched ones; an in-page probe found no offender outside the nav strip
```

## Feedback round 1 (EM and product on step 1)
- Shared spend rule NON_SPEND_CATEGORIES and isSpendOutflow in spendingFromTransactions.ts (mirrors backend spend.go), used by check-in spend, the KPI and the lower donut; tests prove card payments and transfers are excluded from spent and kept in net worth. The monthly chart data comes from the backend trends endpoint, which already applies the same rule.
- useLastVisit: lastSeenAt stamped on visibilitychange (hidden) and pagehide without moving the in-session baseline; storage read in a lazy useState initializer; fake-timer tests.
- Baseline day excluded on purpose (transactions carry dates without times): comments plus same-day tests in checkIn and netWorth. Known approximation: "Since <date>" counts days strictly after that date.
- Overage under $1 shows cents ("$0.30 over"), never "$0 over"; tests added.
- UI tests pin "1 budget is over" (first visit) and "Entertainment is over its limit" (returning); budgets passed as null while loading or failed; plural-alert and no-clause em-dash cases added to checkIn.test.ts.

## Not done / skipped
- Insights card content is the existing InsightCard moved full width into #insights (not the new flagged-items layout).
- InsightTrendChart deleted (replaced by SpendingByMonthCard); FinancialSummary kept (Landing preview uses it).
- "As of <time>" line kept at the top of the Overview so the Dashboard sync test keeps passing; the sub-nav worktree may supersede it.
- Dashboard.test.tsx and DashboardOverview.test.tsx now mock useAuthenticatedSession and add budgets and trends handlers.

## Research used
- none

## Risks and open questions
- Bars use custom Recharts shapes; month selection by keyboard is on the focusable axis ticks.

## Suggested next step
- EM and QA review; merge with the chrome worktree and re-run shots to confirm the 390 overflow is gone.
