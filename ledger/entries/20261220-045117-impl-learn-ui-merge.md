# impl: learn-ui-merge

- Role: impl
- Task: merge origin/dev (PR #34 learn-ui-overhaul) into agent/learn-ui-polish and resolve conflicts
- Branch: agent/learn-ui-polish
- Commit SHA(s): 8db3fba
- Status: done

## Files changed
```
(start 45fae8b; ledger and docs rows omitted, frontend rows from git diff --stat 45fae8b..HEAD)
 .../src/components/LearnYouTab/LearnYouTab.tsx     | 187 ++++++++++++---------
 .../components/LessonHeader/LessonHeader.test.tsx  |  88 ----------
 .../src/components/LessonHeader/LessonHeader.tsx   | 100 -----------
 .../src/components/LessonQuiz/LessonQuiz.test.tsx  |  78 ++++++++-
 frontend/src/components/LessonQuiz/LessonQuiz.tsx  |  79 ++++++---
 .../src/components/LessonResults/LessonResults.tsx |   6 +-
 .../LevelJourneyBar/LevelJourneyBar.test.tsx       |  70 ++++++++
 .../components/LevelJourneyBar/LevelJourneyBar.tsx |  84 +++++++++
 .../YourNumbersPanel/YourNumbersPanel.test.tsx     |   7 +-
 .../YourNumbersPanel/YourNumbersPanel.tsx          |  10 +-
 frontend/src/index.css                             |  10 ++
 frontend/src/views/DashboardLearn.test.tsx         |  86 +++++++---
 frontend/src/views/DashboardLearnLesson.test.tsx   |  37 +++-
 frontend/src/views/DashboardLearnLesson.tsx        | 119 +++++++++----
 .../20261220-003000-product-learn-ui-overhaul.md   |  47 ++++++
 .../entries/20261220-040908-impl-learn-s2-quiz.md  |  33 ++++
 .../20261220-040929-impl-learn-s3-cards-copy.md    |  35 ++++
 .../20261220-040936-impl-learn-s1-journey-bar.md   |  38 +++++
 .../20261220-041134-impl-learn-s5-lesson-page.md   |  33 ++++
 .../20261220-041354-impl-learn-s4-you-tab.md       |  37 ++++
 .../20261220-041643-impl-learn-s6-track-tab.md     |  38 +++++
 .../20261220-042104-impl-learn-feedback-r1.md      |  42 +++++
 .../20261220-043029-qa-learn-ui-overhaul.md        |  46 +++++
 .../20261220-043738-impl-learn-feedback-r2.md      |  45 +++++
 40 files changed, 1733 insertions(+), 415 deletions(-)
```

## Conflicts and resolutions
- docs/specs/mockups/README.md: kept both sections.
- LearnContinueButton.tsx: dev's brand-600 / dark brand-400 fills as primary, our variant/state/labelSuffix props, min-h-11, shared FOCUS_RING.
- LearnContinueButton.test.tsx: add/add, one merged file.
- LessonQuiz.tsx: dev's header with answered counter, fieldset+legend, 48px rows, hint, 48px Check button as base; our LessonResults after a check (replaces dev's inline feedback and "All correct" status), onResultsVisibleChange, retake, "done" anchor. Wrong checked answer keeps dev's amber row until changed.
- LessonResults.tsx (no conflict): level-up card now uses dev's motion-safe:animate-level-pop on the icon instead of our scale transition.
- DashboardLearnLesson.tsx: dev's breadcrumb, h1, chips, 720px column, 17px body, disclaimer after body as base; kept ours: h1 ref and focusHeading, nextLessonAfter, end card hidden while results show, level-up tied to lesson id (banner moved into results), completed chip text, Sources anchor, LessonProgressSteps, FOCUS_RING, 44px links.
- DashboardLearnLesson.test.tsx: merged both sets of tests.

## Dropped
- LessonHeader component and test (duplicated dev's header): breadcrumb trail Learn / Track / Title, track chip, formatted review date, disclaimer-in-header note.
- Dev's standalone "Lesson completed. You earned N XP." paragraph and dev's level-up banner in the view (now in results).
- Dev's inline per-question feedback and "All correct" status in the quiz.

## Dev tests changed
- DashboardLearn.test.tsx: min-h-[44px] -> min-h-11.
- LessonQuiz.test.tsx: dev tests for counter/hint, digits fallback, icons, selected row, XP and practice status, amber row now render via renderQuiz with new props; XP/practice status assert results text; icons test counts all svg aria-hidden; amber test no longer expects the correct question's options.
- DashboardLearnLesson.test.tsx: level-pop assertion looks inside the status card.
- LearnContinueButton.test.tsx: outline-2 -> outline-3 focus assertion, min-h-11.

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (84 files, 694 tests)
cd frontend && npm run build -> pass
npm run shots -- --only lesson ; --only budgets- -> all ok, PNGs in scratchpad e2e-shots-merged
```

## Not done / skipped
- No scenario edits needed; coverage not re-run.

## Research used
- none

## Risks and open questions
- Dev's disclaimer position (after body) wins over our header note; spec learn-ui-polish.md still describes the header note.
- Sources link sits in the chip row and wraps to its own line on phones.

## Suggested next step
- Update learn-ui-polish spec wording for header and completion, then QA.
