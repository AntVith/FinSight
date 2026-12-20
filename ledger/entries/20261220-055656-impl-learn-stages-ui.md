# impl: learn-stages-ui

- Role: impl
- Task: resolve stage5 merge conflicts; build Learn journey and stage tab UI; wire disclaimerFor and professionalNoteFor; visual scenarios
- Branch: agent/learn-stages
- Commit SHA(s): 078384d (merge), 075afcc, b9aa8ed, 2640c21, plus scenarios commit (see git log)
- Status: done

## Files changed
```
 frontend/e2e-visual/scenarios.mjs                  |  21 +-
 .../components/LearnJourney/LearnJourney.test.tsx  |  49 ++++
 .../src/components/LearnJourney/LearnJourney.tsx   |  88 ++++++
 .../LearnTrackTab/LearnTrackTab.test.tsx           |   9 +-
 .../src/components/LearnTrackTab/LearnTrackTab.tsx |   8 +-
 .../src/components/LearnYouTab/LearnYouTab.tsx     |   6 +-
 frontend/src/content/content.test.ts               |  12 +
 frontend/src/content/factsStage5.ts                |  42 ++-
 frontend/src/content/stage5Lessons.ts              | 297 ++++++++++++++++++++-
 frontend/src/utils/learnTabs.test.ts               |  33 ++-
 frontend/src/utils/learnTabs.ts                    |  23 ++
 frontend/src/views/DashboardLearn.test.tsx         |  28 +-
 frontend/src/views/DashboardLearnLesson.test.tsx   |  24 +-
 frontend/src/views/DashboardLearnLesson.tsx        |  13 +-
 .../entries/20261220-055015-impl-learn-stage5.md   |  38 +++
 15 files changed, 667 insertions(+), 24 deletions(-)
```

## Commands run
```
cd frontend && npm ci -> pass
npm run lint -> pass
npx tsc -b -> pass
npm test -> pass (96 files, 912 tests)
npm run build -> pass (chunk size warning only)
npm run shots -- --only learn -> ok, viewed 1280 and 390, light and dark
```

## Not done / skipped
- Age tailoring: seam only (LearnJourney suggestedTrackIds prop, empty by default); no profile data read.
- Tab strip unchanged (already scrolls with edge fades; checked at 390).

## Risks and open questions
- Tax year mismatch across irs-confirmed lessons, figures untouched: Stage 3 says 2027, Stage 4 2025, Stage 5 2026, Stages 1-2 2026.
- You tab footer still uses the tax-only LEARN_DISCLAIMER.
- Fixed ALL_LESSON_IDS in scenarios.mjs to include the 15 new lessons.

## Suggested next step
- Confirm tax years with the reviewer; wire age suggestions in a later step.
