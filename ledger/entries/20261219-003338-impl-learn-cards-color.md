# impl: learn-cards-color

- Role: impl
- Task: Learn You tab section cards, badges inside level card, emerald/green replaced by brand tokens
- Branch: agent/financial-literacy
- Commit SHA(s): ed98094
- Status: done

## Files changed
```
 docs/specs/mockups/learn-tabs/mobile.html          |  7 +-
 docs/specs/mockups/learn-tabs/states.html          |  4 +-
 docs/specs/mockups/learn-tabs/you-tab.html         | 22 +++----
 .../src/components/AboutYouCtas/AboutYouCtas.tsx   | 14 ++--
 .../components/CalculatorPanel/CalculatorPanel.tsx | 11 ++--
 .../LearnContinueButton/LearnContinueButton.tsx    |  2 +-
 .../components/LearnLessonCard/LearnLessonCard.tsx | 12 ++--
 frontend/src/components/LearnTabs/LearnTabs.tsx    |  4 +-
 .../src/components/LearnTrackTab/LearnTrackTab.tsx |  4 +-
 .../src/components/LearnYouTab/LearnYouTab.tsx     | 76 +++++++++++-----------
 frontend/src/components/LessonQuiz/LessonQuiz.tsx  |  8 +--
 frontend/src/components/LevelIcon/LevelIcon.tsx    |  2 +-
 .../src/components/ProgressRing/ProgressRing.tsx   |  2 +-
 .../YourNumbersPanel/YourNumbersPanel.tsx          |  4 +-
 frontend/src/views/DashboardLearn.test.tsx         | 10 ++-
 frontend/src/views/DashboardLearn.tsx              |  2 +-
 frontend/src/views/DashboardLearnLesson.tsx        | 10 +--
 17 files changed, 100 insertions(+), 94 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test (x2) -> pass (77 files, 581 tests, both runs)
cd frontend && npm run build -> pass (chunk size warning only)
cd frontend && npm run test:coverage -> pass (All files 94.88 stmts)
cd frontend && npm run shots -- --only learn -> pass; npm run shots (full) -> pass, exit 0
```
Screenshots reviewed (cards, badges at bottom of level card, teal, dark readable, no overflow):
- frontend/e2e-visual/out/learn-progressed-1280.png
- frontend/e2e-visual/out/learn-progressed-dark-1280.png
- frontend/e2e-visual/out/learn-progressed-390.png
- frontend/e2e-visual/out/learn-track-money-1280.png

## Not done / skipped
- LevelIcon leaves and CalculatorPanel series moved from green to brand teal (dark series #5cd0e6, light #0b7285); mascot is now a teal plant by request of "no green".
- ProgressRing and mockup track-tab.html needed no layout change.

## Research used
- none

## Risks and open questions
- Nested bordered lesson cards inside the Picked for you card; looks fine but is a design call.

## Suggested next step
- CEO review and QA.
