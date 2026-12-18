# impl: overview-logic

- Role: impl
- Task: Slice C step 1, pure logic and hook for the Overview redesign (no UI)
- Branch: agent/overview-redesign
- Commit SHA(s): 9a11e2e a2c046f 3f296d0 
- Status: done

## Files changed
```
 frontend/src/hooks/useLastVisit.test.tsx | 126 ++++++++++++++++
 frontend/src/hooks/useLastVisit.ts       |  82 +++++++++++
 frontend/src/types/index.ts              |  58 ++++++++
 frontend/src/utils/checkIn.test.ts       | 243 +++++++++++++++++++++++++++++++
 frontend/src/utils/checkIn.ts            | 218 +++++++++++++++++++++++++++
 frontend/src/utils/netWorth.test.ts      | 201 +++++++++++++++++++++++++
 frontend/src/utils/netWorth.ts           | 179 +++++++++++++++++++++++
 7 files changed, 1107 insertions(+)
```

## Commands run
```
cd frontend && npm run lint -> pass (no output)
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (278 tests; 44 new: 14 netWorth, 20 checkIn, 10 useLastVisit)
cd frontend && npm run build -> pass (chunk size warning only, pre-existing)
```

## Not done / skipped
- No UI; no wiring into DashboardOverview.

## Research used
- none

## Risks and open questions
- Spec ambiguities resolved: pending transactions are excluded from history and spending (settled only); granularity is weekly for 3M and 6M, monthly for 1Y; "enough history" means at least 30 days of synced transactions and 2 points; points before the earliest transaction are dropped; "since" a baseline means transactions dated strictly after the baseline's local day, and the delta is null when history does not reach that day.
- Null balance counts as 0; null/unknown AccountID rows are skipped.
- First visit hides a zero spend clause; default visit hides a zero net worth change.
- lastSeenAt is stamped on hook mount only, so a tab left open for hours makes the next reload's baseline the mount time.
- Hook sets state during render to stay stable and flicker-free; the storage write is idempotent so StrictMode double render is safe.
- Money uses a local whole-dollar helper because formatCurrency always prints cents.

## Suggested next step
- Build the check-in card and Net worth card components consuming these utils.
