# impl: theme-tokens

- Role: impl
- Task: Slice B step 1, lagoon brand tokens and status palette across the app
- Branch: agent/theme-chrome (start SHA 56d1d8a)
- Commit SHA(s): 90d33c2
- Status: done

## Files changed
```
 .../src/components/AccountCard/AccountCard.tsx     |  4 +--
 frontend/src/components/BudgetForm/BudgetForm.tsx  |  2 +-
 frontend/src/components/BudgetRow/BudgetRow.tsx    | 12 ++++----
 .../FinancialSummary/FinancialSummary.test.tsx     |  2 +-
 .../FinancialSummary/FinancialSummary.tsx          | 12 ++++----
 .../src/components/InsightCard/InsightCard.tsx     |  4 +--
 .../components/InsightSkeleton/InsightSkeleton.tsx |  2 +-
 .../LandingNarrativeStack.tsx                      | 18 ++++++------
 .../components/LandingPreview/LandingPreview.tsx   |  2 +-
 frontend/src/components/LinkButton/LinkButton.tsx  |  2 +-
 .../MoneyFlowSparkRibbon/MoneyFlowSparkRibbon.tsx  | 12 ++++----
 frontend/src/components/Navbar/Navbar.tsx          | 10 +++----
 .../RouteErrorBoundary/RouteErrorBoundary.tsx      |  2 +-
 .../SignUpSignInButtons/SignUpSignInButtons.tsx    |  2 +-
 .../TopMerchantsBreakdown.tsx                      |  4 +--
 .../TransactionTable/TransactionTable.tsx          | 14 ++++-----
 frontend/src/index.css                             | 33 ++++++++++++++--------
 frontend/src/views/Connect.tsx                     |  2 +-
 frontend/src/views/Dashboard.tsx                   |  2 +-
 frontend/src/views/DashboardAccounts.tsx           |  6 ++--
 frontend/src/views/DashboardOverview.tsx           |  6 ++--
 frontend/src/views/Landing.tsx                     |  2 +-
 frontend/src/views/Login.tsx                       |  4 +--
 frontend/src/views/Register.tsx                    |  4 +--
 24 files changed, 86 insertions(+), 77 deletions(-)
```

## Commands run
```
cd frontend && npm run shots (before and after, all scenarios) -> ran; only the known 390 overflow flagged
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (39 files, 234 tests)
cd frontend && npm run build -> pass (chunk size warning only)
```
Token map: brand-50 #f0fafc, 100 #e1f4f8 (accent-soft), 200 #a9dce6 (accent-tint), 300 #86d6e6, 400 #5cd0e6 (accent-dark), 500 #1fa2b8, 600 #0b7285 (accent, accent-strong, accent-ink), 700 #0a5f6f, 800 #0b4d59, 900 #0c3f49, 950 #06262d. Status tokens: --color-status-{ok-bg,ok-ink,warn-bg,warn-ink,warn-bar,over-bg,over-ink,over-bar,over-tint}.

## Not done / skipped
- AccountCard investment badge purple changed to slate; SpendingChart and InsightTrendChart category palettes left multi-color (categorical).
- InsightCard rose/red markers and MoneyFlow rose "money out" left (red restyle is a later slice).

## Research used
- none

## Risks and open questions
- Existing FinancialSummary test asserted text-emerald-600; updated to text-brand-700.

## Suggested next step
- Step 2: chrome (sub nav, account menu).
