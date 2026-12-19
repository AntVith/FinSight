# impl: learn-context

- Role: impl
- Task: step 4, learn api client functions and LearnContext provider
- Branch: agent/financial-literacy
- Commit SHA(s): 559de2e
- Status: done

## Files changed
```
 frontend/src/App.tsx                       |   5 +-
 frontend/src/api/client.ts                 |  27 ++++++
 frontend/src/context/LearnContext.test.tsx | 140 +++++++++++++++++++++++++++
 frontend/src/context/LearnContext.tsx      | 150 +++++++++++++++++++++++++++++
 frontend/src/types/index.ts                |  15 ++-
 5 files changed, 335 insertions(+), 2 deletions(-)
```
(start SHA 69e3af7, stat limited to my files; a sibling commits utils concurrently)

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (482 tests, 65 files)
cd frontend && npm run test:coverage -> pass (all files 94.7% stmts; LearnContext.tsx 100% lines)
```

## Not done / skipped
- none. Renamed LearnProfile.income_band to monthly_income_band (content tests did not reference it). Added LearnCompletion, LearnProgressResponse, LearnProfilePatch types. Provider wraps Dashboard inside RequireAuth. XP and level come from utils/learnLevels.ts.

## Research used
- none

## Risks and open questions
- Provider only covers /dashboard; a Learn route outside it must be wrapped too.

## Suggested next step
- Build the Learn view consuming useLearn.
