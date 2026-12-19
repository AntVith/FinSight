# impl: learn-provider-fix

- Role: impl
- Task: scope LearnProvider to signed-in users above the Navbar; hash-scroll to #about-you
- Branch: agent/financial-literacy
- Commit SHA(s): 01b6d0e
- Status: done

## Files changed
```
 frontend/src/App.test.tsx                  | 30 +++++++++++++++++++++++++++++-
 frontend/src/App.tsx                       | 15 ++++++++++-----
 frontend/src/views/DashboardLearn.test.tsx | 24 +++++++++++++++++++++---
 frontend/src/views/DashboardLearn.tsx      | 10 ++++++++++
 4 files changed, 70 insertions(+), 9 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (72 files, 526 tests)
cd frontend && npm run test:coverage -> pass (all files 94.76% stmts; App.tsx 94.73%)
```

## Not done / skipped
- none

## Research used
- none

## Risks and open questions
- LearnScope switches wrapper on sign-in/out, so the tree under it remounts at those moments (login navigates away anyway; logout navigates first).

## Suggested next step
- Review, then QA.
