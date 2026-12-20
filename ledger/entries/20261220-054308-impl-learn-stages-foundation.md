# impl: learn-stages-foundation

- Role: impl
- Task: Step 1 of Learn stages Phase A: 5-stage types, claims, empty stage files, 8 levels, journey bar, generic content tests
- Branch: agent/learn-stages
- Commit SHA(s): 36f6a06, 81d97ca (start d22346b)
- Status: done

## Files changed
```
  .../LearnTrackTab/LearnTrackTab.test.tsx           |   2 +-
  .../src/components/LearnTrackTab/LearnTrackTab.tsx |   2 +-
  .../src/components/LearnYouTab/LearnYouTab.tsx     |   2 +-
  frontend/src/components/LevelIcon/LevelIcon.tsx    |  39 ++++-
  .../LevelJourneyBar/LevelJourneyBar.test.tsx       |  44 +++--
  .../components/LevelJourneyBar/LevelJourneyBar.tsx |  23 ++-
  frontend/src/content/content.test.ts               | 179 ++++++++++++++++++---
  frontend/src/content/facts.ts                      |   6 +
  frontend/src/content/factsStage3.ts                |   3 +
  frontend/src/content/factsStage4.ts                |   3 +
  frontend/src/content/factsStage5.ts                |   3 +
  frontend/src/content/index.ts                      |  34 +++-
  frontend/src/content/lessons.ts                    |  67 +++++---
  frontend/src/content/stage3Lessons.ts              |  11 ++
  frontend/src/content/stage4Lessons.ts              |  11 ++
  frontend/src/content/stage5Lessons.ts              |  11 ++
  frontend/src/types/index.ts                        |  24 ++-
  frontend/src/utils/learnLevels.test.ts             |  22 ++-
  frontend/src/utils/learnLevels.ts                  |  11 +-
  frontend/src/views/DashboardLearn.test.tsx         |   8 +-
  frontend/src/views/DashboardLearnLesson.test.tsx   |   2 +-
  21 files changed, 424 insertions(+), 83 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (817 tests, 94 files)
cd frontend && npm run build -> pass (chunk size warning only)
cd frontend && npm run shots -- --only learn -> pass (22 scenario/viewport runs ok)
```

## Not done / skipped
- No lessons written; DashboardLearnLesson.tsx and the lesson page untouched, so the page still shows LEARN_DISCLAIMER (disclaimerFor and professionalNoteFor exist but are not wired yet).
- No screenshot of Grove, Orchard or Forest: harness fixtures cap at 150 XP and scenarios.mjs was out of scope.

## Research used
- none

## Risks and open questions
- Journey bar decision: stops are equally spaced (1/7 apart) instead of proportional to XP; the fill interpolates by XP inside each gap. At 390 only the current label shows (unchanged rule); all labels from 48rem.
- Evergreen regex: symbols ($, %) and years always fail; spelled-out amounts ("5 percent", "1,000 dollars") fail except for three existing worked-example lessons (budget-50-30-20, emergency-fund, compound-interest), listed by id in the test.
- claims: trump-account-basics, trump-account-children, deductions-vs-credits are irs-confirmed; the other 7 are evergreen and no longer carry taxYear, so their stamp changes from "Tax year 2026, last reviewed X" to "Last reviewed X" (tax-year-checklist included).
- "Stage finished" replaces "Track finished" in badge and tab copy; badge id stays track_finished.
- A user who finishes all 10 lessons (150 XP) now sees Money tree with "65 XP to Grove", not "Top level reached"; the "You finished every lesson" card is unchanged.
- tracks filters out stages with no lessons, so the tab strip still shows two tabs until content lands.

## Suggested next step
- Content steps for stages 3 to 5 in parallel, then journey card and tabs.
