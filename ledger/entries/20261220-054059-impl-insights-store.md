# impl: insights-store

- Role: impl
- Task: Fix insights not appearing in history after generation
- Branch: agent/insights-fix
- Commit SHA(s): 3fc44d1
- Status: done

## Files changed
```
 README.md                                                        | 2 +-
 backend/api/insights_handlers.go                                 | 2 +-
 backend/db/repository/insights.go                                | 9 +++++----
 backend/db/repository/insights_test.go                           | 6 +++---
 backend/internal/insights/insights.go                            | 1 +
 backend/openapi.yaml                                             | 4 ++--
 .../src/components/InsightHistoryList/InsightHistoryList.tsx     | 5 ++++-
 frontend/src/views/Dashboard.test.tsx                            | 1 +
 frontend/src/views/Dashboard.tsx                                 | 5 +++++
 9 files changed, 23 insertions(+), 12 deletions(-)
```

## Commands run
```
cd backend && go build ./... , gofmt -l . , go vet ./... -> pass
cd backend && go test ./... -> pass (DB tests skip without TEST_DATABASE_URL, so the updated repository test was not executed)
cd frontend && npm run lint, npx tsc -b -> pass
cd frontend && npm test -> pass (757/757; one transient failure on a full run, passed on rerun)
```

## Not done / skipped
- Repository DB test updated but not run locally (no test database).

## Research used
- none

## Risks and open questions
- Root cause: backend/db/repository/insights.go ListInsightHistory used DISTINCT ON (period_start), so runs in one month collapsed to one row.
- Generation failures stay log-only; the UI now errors when polling times out. No status endpoint exists.
- Insights already lost are unrecoverable if they failed; those stored but hidden are still in the table (up to 12 retained) and now appear.

## Suggested next step
- Run the repository test against a test database in CI.
