# impl: account-coverage-fixes

- Role: impl
- Task: Restore frontend coverage after QA FAIL (tests only)
- Branch: agent/account-settings
- Commit SHA(s): 7a3df65
- Status: done

## Files changed
Start SHA 7746ac7fc3c28fd4d20127474a00a73863b60b86.
```
 frontend/src/hooks/useAccounts.test.ts   | 63 ++++++++++++++++++++++++++++++++
 frontend/src/hooks/useProfile.test.tsx   | 55 ++++++++++++++++++++++++++++
 frontend/src/views/AccountBanks.test.tsx | 14 +++++++
 frontend/src/views/Register.test.tsx     | 30 ++++++++++++++-
 4 files changed, 161 insertions(+), 1 deletion(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm run test:coverage -> pass (91 files, 703 tests)
Statements 95.21, Branches 91.54, Functions 93.96, Lines 96.01
```

## Not done / skipped
- No source changes. Register.tsx line 44 (impossible date) stays uncovered because jsdom sanitizes date input values.

## Research used
- none

## Risks and open questions
- none

## Suggested next step
- Re-run QA.
