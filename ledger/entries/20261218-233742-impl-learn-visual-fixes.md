# impl: learn-visual-fixes

- Role: impl
- Task: fix Learn dark mode, page title (one h1) and related-lessons-first group
- Branch: agent/financial-literacy
- Commit SHA(s): b3f0ab6
- Status: done

## Files changed
```
 docs/specs/financial-literacy-tab.md               |  30 ++++-
 docs/specs/mockups/README.md                       |   7 +
 docs/specs/mockups/learn-tabs/mobile.html          |  72 +++++++++++
 docs/specs/mockups/learn-tabs/states.html          |  52 ++++++++
 docs/specs/mockups/learn-tabs/track-tab.html       |  73 +++++++++++
 docs/specs/mockups/learn-tabs/you-tab.html         | 143 +++++++++++++++++++++
 .../src/components/AboutYouCtas/AboutYouCtas.tsx   |  26 ++--
 .../components/CalculatorPanel/CalculatorPanel.tsx |  16 +--
 .../components/LearnLessonCard/LearnLessonCard.tsx |  10 +-
 frontend/src/components/LessonQuiz/LessonQuiz.tsx  |  13 +-
 .../YourNumbersPanel/YourNumbersPanel.tsx          |  20 +--
 frontend/src/views/Dashboard.test.tsx              |  12 ++
 frontend/src/views/Dashboard.tsx                   |   4 +-
 frontend/src/views/DashboardLearn.test.tsx         |  20 ++-
 frontend/src/views/DashboardLearn.tsx              |  62 +++++----
 frontend/src/views/DashboardLearnLesson.tsx        |  24 ++--
 .../20261218-233317-product-learn-tabs-ui.md       |  39 ++++++
 17 files changed, 537 insertions(+), 86 deletions(-)
```

## Commands run
```
npm run lint -> pass
npx tsc -b -> pass
npm test (x2) -> pass (74 files, 543 tests)
npm run shots -- --only learn -> pass; npm run shots -> pass, no failures
npm run test:coverage -> pass (lines 95.3%, branches 91.06%)
```

## Not done / skipped
- Recharts axis, grid and tooltip colors in CalculatorPanel keep defaults in dark mode (not screenshot-covered).

## Research used
- none

## Risks and open questions
- Learn views' own headings are now h2 (Your level, lesson title) so Dashboard's "Learn" is the only h1.

## Suggested next step
- Review dark charts in the calculator panel.
