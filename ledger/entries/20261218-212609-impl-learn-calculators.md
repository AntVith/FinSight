# impl: learn-calculators

- Role: impl
- Task: step 3, pure learn calculators and level helpers
- Branch: agent/financial-literacy
- Commit SHA(s): 3282910
- Status: done

## Files changed
```
 frontend/src/utils/learnCalculators.test.ts | 77 +++++++++++++++++++++++++++
 frontend/src/utils/learnCalculators.ts      | 80 +++++++++++++++++++++++++++++
 frontend/src/utils/learnLevels.test.ts      | 68 ++++++++++++++++++++++++
 frontend/src/utils/learnLevels.ts           | 75 +++++++++++++++++++++++++++
 4 files changed, 300 insertions(+)
```
(stat limited to my paths; sibling commits share the range)

## Commands run
```
npm run lint -> fail (2 errors, both in src/context/LearnContext.tsx, not my files)
npx tsc -b -> pass
npm test -> pass (482 passed)
npm run test:coverage -> pass (all files 94.65 stmts)
```

## Not done / skipped
- Quiz first try is not persisted by the backend; deriveBadges takes it as an input list.

## Research used
- none

## Risks and open questions
- XP thresholds (20/60/105/135) assume the 150 XP catalog; revisit if lessons change.

## Suggested next step
- Fix react-refresh lint in LearnContext (split context from provider), then wire views.
