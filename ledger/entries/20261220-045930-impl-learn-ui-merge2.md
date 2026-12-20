# impl: learn-ui-merge2

- Role: impl
- Task: Fix tests and visual scenarios broken by the PR #35 removal of the Accounts dashboard tab
- Branch: agent/learn-ui-polish
- Commit SHA(s): 314624b
- Status: done

## Files changed
```
 frontend/e2e-visual/scenarios.mjs     |  3 +--
 frontend/src/views/Dashboard.test.tsx | 13 +++++++------
 2 files changed, 8 insertions(+), 8 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (756 passed)
cd frontend && npm run build -> pass (chunk size warning only)
cd frontend && npm run shots -- --only budgets- -> pass
cd frontend && npm run shots -- --only lesson -> pass
```

## Not done / skipped
- none

## Research used
- none

## Risks and open questions
- /account/* uses its own Account.tsx layout with a visible h1 "Account"; our sr-only change does not touch it.
- README line 137 and App.test.tsx already describe the /dashboard/accounts redirect; left as is.

## Suggested next step
- Push and re-check PR CI.
