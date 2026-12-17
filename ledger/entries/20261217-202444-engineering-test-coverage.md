# eng: test-coverage

- Role: eng
- Task: Add backend and frontend automated tests with coverage, plus CI coverage step
- Branch: agent/test-coverage
- Commit SHA(s): 6b387d4, 69fb150, 439633c, 7790948, a06f94c (base a23028a)
- Status: done

## Files changed
```
 .claude/WORKFLOW.md                                |    4 +-
 .github/workflows/ci.yml                           |    6 +
 .gitignore                                         |    2 +
 README.md                                          |   16 +
 backend/api/http_test.go                           |  315 ++++
 backend/internal/auth/auth_primitives_test.go      |  140 ++
 backend/internal/auth/service_test.go              |  151 ++
 backend/internal/insights/insights_test.go         |  156 ++
 backend/internal/ratelimit/limiter_test.go         |  100 ++
 frontend/eslint.config.js                          |    2 +-
 frontend/package-lock.json                         | 1555 +++++++++++++++++++-
 frontend/package.json                              |   13 +-
 frontend/src/App.test.tsx                          |  136 ++
 frontend/src/api/client.test.ts                    |  325 ++++
 .../components/AccountCard/AccountCard.test.tsx    |   55 +
 .../DashboardSubNav/DashboardSubNav.test.tsx       |   19 +
 .../FinancialSummary/FinancialSummary.test.tsx     |   64 +
 .../components/InsightCard/InsightCard.test.tsx    |   44 +
 .../InsightSkeleton/InsightSkeleton.test.tsx       |   17 +
 .../LandingNarrativeStack.test.tsx                 |   21 +
 .../LandingPreview/LandingPreview.test.tsx         |   32 +
 .../src/components/LinkButton/LinkButton.test.tsx  |   59 +
 .../MoneyFlowSparkRibbon.test.tsx                  |   45 +
 frontend/src/components/Navbar/Navbar.test.tsx     |   84 ++
 .../components/RequireAuth/RequireAuth.test.tsx    |   63 +
 .../RotatingStatusMarquee.test.tsx                 |   57 +
 .../RouteErrorBoundary/RouteErrorBoundary.test.tsx |   51 +
 .../SecuredByPlaid/SecuredByPlaid.test.tsx         |   17 +
 .../SignUpSignInButtons.test.tsx                   |   46 +
 .../SpendingChart/SpendingChart.test.tsx           |   46 +
 .../TopMerchantsBreakdown.test.tsx                 |   75 +
 .../TransactionTable/TransactionTable.test.tsx     |  120 ++
 frontend/src/context/ThemeContext.test.tsx         |   57 +
 frontend/src/hooks/useSyncRateLimit.test.ts        |   54 +
 frontend/src/test/authSession.ts                   |   15 +
 frontend/src/test/fixtures.ts                      |   51 +
 frontend/src/test/outlet.tsx                       |   31 +
 frontend/src/test/server.ts                        |    4 +
 frontend/src/test/setup.ts                         |   24 +
 frontend/src/utils/coerceInsightResponse.test.ts   |   47 +
 frontend/src/utils/formatters.test.ts              |   46 +
 frontend/src/utils/sanitizeReturnPath.test.ts      |   27 +
 .../src/utils/spendingFromTransactions.test.ts     |   56 +
 frontend/src/views/Connect.test.tsx                |  115 ++
 frontend/src/views/Dashboard.test.tsx              |  249 ++++
 frontend/src/views/DashboardAccounts.test.tsx      |   61 +
 frontend/src/views/DashboardOverview.test.tsx      |   78 +
 frontend/src/views/DashboardTransactions.test.tsx  |   21 +
 frontend/src/views/Landing.test.tsx                |   56 +
 frontend/src/views/Login.test.tsx                  |  123 ++
 frontend/src/views/Register.test.tsx               |  123 ++
 frontend/vite.config.ts                            |   22 +-
 52 files changed, 5017 insertions(+), 79 deletions(-)
```

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l . -> pass (no output)
cd backend && go vet ./... -> pass
cd backend && go test ./... -> pass (api, auth, crypto, insights, plaid, ratelimit ok)
cd backend && go test ./... -coverpkg=./... -coverprofile=coverage.out; go tool cover -func=coverage.out | tail -1 -> total 34.3%
  (local toolchain lacks covdata, so untested packages print an error; CI uses setup-go)
cd frontend && npm run lint -> pass (0 problems)
cd frontend && npx tsc -b -> pass
cd frontend && npm run build -> pass
cd frontend && npm test -> pass (34 files, 198 tests)
cd frontend && npm run test:coverage -> pass; All files 90.92% stmts, 90.53% branch, 92.62% funcs
```

## Not done / skipped
- qa-reviewer not run (this agent has no spawn tool); needs a reviewer pass.
- Uncovered by design: backend db/repository, db, cmd, cmd/seeddemo, internal/accounts, internal/transactions, plaid client calls, DB-backed auth service paths and handlers (need DB or refactor); frontend AuthContext, usePlaidLink (human gates), main.tsx.

## Research used
- none

## Risks and open questions
- Added devDependencies approved by the human: vitest, @vitest/coverage-v8, jsdom, Testing Library, jest-dom, user-event, msw.
- jsdom requires Node 22.22.2+; CI uses node-version 22 (latest 22.x).
- TransactionTable resets paging on a zero-delay timer after mount (tests wait for it); not a user-visible bug.

## Suggested next step
- Human review; decide on AuthContext tests and whether to allow DB-test seams.
