# impl: learn-numbers

- Role: impl
- Task: step 8, "your numbers" panel on the Learn tab (human-approved read of 3 endpoints)
- Branch: agent/financial-literacy
- Commit SHA(s): see below (docs(spec) then feat(fe)); start 9ac0623
- Status: done

## Files changed
```
 docs/specs/financial-literacy-tab.md               |   6 +-
 .../YourNumbersPanel/YourNumbersPanel.test.tsx     |  86 ++++++++++++++
 .../YourNumbersPanel/YourNumbersPanel.tsx          | 124 +++++++++++++++++++++
 frontend/src/hooks/useLearnNumbers.ts              |  53 +++++++++
 frontend/src/utils/needsWants.test.ts              |  72 ++++++++++++
 frontend/src/utils/needsWants.ts                   |  76 +++++++++++++
 frontend/src/views/DashboardLearn.test.tsx         |  10 +-
 frontend/src/views/DashboardLearn.tsx              |   3 +
 8 files changed, 426 insertions(+), 4 deletions(-)
```

## Commands run
```
npm run lint -> pass
npx tsc -b -> pass
npm test -> pass (74 files, 538 tests)
npm run test:coverage -> pass (all files 94.81% stmts)
```

## Not done / skipped
- GET /api/budgets is not read: trends plus accounts were enough for the split and runway (approval is a ceiling, not a requirement).

## Research used
- none

## Risks and open questions
- OTHER and unknown categories count as wants; food counts as needs. Split is approximate and labeled so.
- Runway uses depository balances only. Dollar units assumed for trends and balances.

## Suggested next step
- Engineering review.
