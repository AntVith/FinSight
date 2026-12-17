# qa: insight-history

- Role: qa
- Task: Review agent/insight-history against docs/specs/insight-history.md
- Branch: agent/insight-history
- Commit SHA(s): bf3717f (reviewed head; base 0c84069)
- Status: done
- Verdict: PASS (with flags)

## Files changed
```
 18 files changed, 1384 insertions(+), 54 deletions(-)
(18 files: migration 005, repository insights/spend, internal/insights, api handlers, openapi, README, 2 FE components, types, client, DashboardOverview, eng ledger)
```

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l . -> pass (no output)
cd backend && go vet ./... -> pass
TEST_DATABASE_URL=<throwaway local PG16> go test -count=1 -p 1 ./... -> pass (all ok, 0 skipped; DB tests RAN)
cd frontend && npm run lint -> pass; npx tsc -b -> pass; npm run build -> pass (chunk size warning only)
diff scan for secrets/console.log/any/ts-ignore/em-dash/default export/.then -> no findings
```

## Criteria
1 PASS TestTwoRunsAppendTwoRowsInDatabase, TestInsertInsightAppendsAndTrims (DB).
2 PASS TestInsightMigrationIsIdempotentAndBackfills; 005 drops unique via catalog lookup (001 inline UNIQUE is a constraint), ADD COLUMN IF NOT EXISTS, backfill only NULLs, then SET NOT NULL.
3 PASS TestMonthlyCategorySpend (pending/transfer/income excluded, zero-fill via BuildTrends test).
4 PASS TestInsightTrendsValidationAndShape, TestInsightRoutesRequireBearer; 400 on out-of-range, documented.
5 PASS TestInsightHistoryNewestFirstIsolatedAndLimited and repository test (two users, limit).
6 PASS TestStoredTopCategoriesComeFromSQLNotModel; prompt includes both months.
7 PASS TestParseInsightOutput, retry-once and fail-without-panic tests.
8 PASS TestLogsCarryNoPromptNamesOrModelOutput.
9 PASS TestInsertInsightAppendsAndTrimsToTwelve.
10 UNTESTABLE here (manual). Code review: each component has own loading, error (role=alert) and empty state, rendered in a separate grid so one failure does not blank the rest; uses formatCategoryName.
11 PASS see commands.

## Flags
- Deviation: failed runs store no row (spec: "store a failed state"). Failure is logged (outcome=failed) and returns ErrRunFailed; prior insight stays latest. Defensible (no failed-state column, no migration need, avoids junk rows consuming the 12-row retention), but it departs from the approved spec; needs human acceptance.
- Count added to shared CategorySpend (spend.go): additive, one extra COUNT(*); budgets tests still pass. Low risk; needed for top_categories count.
- 400 (not clamp) on limit/months: matches spec "400 or clamped as documented"; documented in openapi and README.
- max_tokens 1000 -> 2000 as spec proposed.
- Migration safety: retention trims by created_at over existing single rows, no data loss; NOT NULL set after backfill; not wrapped in extra txn here (runner applies in transaction per CLAUDE.md). DISTINCT ON history collapses to one per month (matches decision).
- Minor: the model-call error text is wrapped with %v (no prompt or response body; fine). Handler log line for failed generation logs err text only.
- Gates touched: migration, Claude prompt handling, financial-data reads; no deps, env vars, deploy config or auth code changed.

## Not done / skipped
- Criterion 10 manual browser check.

## Research used
- none

## Risks and open questions
- Human to accept the no-failed-row deviation.

## Suggested next step
- Open PR into dev after human accepts the deviation.
