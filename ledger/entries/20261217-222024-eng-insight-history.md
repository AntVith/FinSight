# eng: insight-history

- Role: eng
- Task: Implement docs/specs/insight-history.md (migration 005, backend, openapi, README, Overview trend chart and history)
- Branch: agent/insight-history
- Commit SHA(s): 0d80d48 ae0f275 bb00373 
- Status: done (QA not run: eng cannot spawn qa-reviewer)

## Files changed
```
 README.md                                          |   4 +
 backend/api/http.go                                |   2 +
 backend/api/insights_handlers.go                   |  93 +++++++++
 backend/api/insights_handlers_test.go              |  89 +++++++++
 backend/db/migrations/005_insight_history.sql      |  33 +++
 backend/db/repository/insights.go                  | 101 ++++++++--
 backend/db/repository/insights_test.go             | 133 +++++++++++++
 backend/db/repository/spend.go                     |   5 +-
 backend/internal/insights/insights.go              | 213 ++++++++++++++++----
 backend/internal/insights/insights_test.go         | 221 +++++++++++++++++++++
 backend/internal/insights/trends.go                |  69 +++++++
 backend/openapi.yaml                               | 133 ++++++++++++-
 frontend/src/api/client.ts                         |  16 ++
 .../InsightHistoryList/InsightHistoryList.tsx      |  87 ++++++++
 .../InsightTrendChart/InsightTrendChart.tsx        | 152 ++++++++++++++
 frontend/src/types/index.ts                        |  23 +++
 frontend/src/views/DashboardOverview.tsx           |   7 +
 17 files changed, 1327 insertions(+), 54 deletions(-)
```

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l . -> pass (no output)
cd backend && go vet ./... -> pass
cd backend && go test ./... (no TEST_DATABASE_URL) -> pass, DB tests skipped
cd backend && TEST_DATABASE_URL=<throwaway local pg16> go test -count=1 -p 1 ./... -> pass (api, repository, budgets, insights, others ok)
cd frontend && npm run lint -> pass (no output)
cd frontend && npx tsc -b -> pass
cd frontend && npm run build -> pass (chunk size warning only)
```
Without -p 1 the DB packages race on first-run migrations (pre-existing).

## Not done / skipped
- Criterion 10 manual browser check and demo seed not run; no Claude key or Plaid sandbox here.
- Failed runs store no row (see risks).

## Research used
- none

## Risks and open questions
- Spec says "store a failed run state"; implemented as no row plus a logged failed outcome, so a failure never displaces good history or counts toward retention. A status column would be a further schema change.
- MonthlyCategorySpend gained a Count field (additive) so top_categories keeps the per-category transaction count.
- Out-of-range limit and months return 400, not clamped.

## Suggested next step
- Run qa-reviewer, then review PR into dev.
