# impl: learn-ui-fixes

- Role: impl
- Task: Fix the four visual defects from the learn-ui-shots entry
- Branch: agent/learn-ui-polish
- Commit SHA(s): 0dda989, 8020d49 (start eb47ef2)
- Status: done

## Files changed
```
 .../LearnContinueButton/LearnContinueButton.tsx    |  4 +-
 .../components/LessonHeader/LessonHeader.test.tsx  | 14 ++++
 .../src/components/LessonHeader/LessonHeader.tsx   |  9 +--
 .../LessonProgressSteps.test.tsx                   |  7 ++
 .../LessonProgressSteps/LessonProgressSteps.tsx    |  4 +-
 frontend/src/components/LessonQuiz/LessonQuiz.tsx  |  5 +-
 .../LessonResults/LessonResults.test.tsx           | 79 ++++++++++++++++++++++
 .../src/components/LessonResults/LessonResults.tsx | 11 +--
 frontend/src/utils/focusRing.ts                    |  3 +
 frontend/src/views/DashboardBudgets.tsx            |  6 +-
 frontend/src/views/DashboardLearnLesson.tsx        |  5 +-
 11 files changed, 130 insertions(+), 17 deletions(-)
```

## Fixes
1. Budgets switcher border light gray-400 to gray-500 (dark unchanged): 4.84 vs white.
2. New shared FOCUS_RING (3px, offset, brand-600 light, cyan-300 dark) on crumbs, Sources link, step links, Go to the quiz, Next lesson/Back buttons, Retake, Try again, Check answers, answer radios, load-error retry. Light 5.59, dark 12.28 (gray-900) / 10.16 (gray-800).
3. Disclaimer note now bordered. Criterion 26 requires 3:1 chip and note borders, so neutral chips changed too: slate-500 light (4.35 vs chip fill, 4.77 vs white), gray-500 dark (3.04 vs gray-800, 3.67 vs gray-900). Accent chips have no border and are left.
4. Level-up: XP carried into the new level already drew a hatched segment; when XP lands exactly on the threshold nothing is carried, so the text now reads "just reached" and the label says so instead of "0 of N XP". No fake segment drawn.

## Commands run
```
npm run lint -> pass
npx tsc -b -> pass
npm test -> pass, 83 files, 670 tests
npm run build -> pass
npm run shots -- --only budgets- and --only lesson -> all ok; PNGs copied to scratchpad e2e-shots/
```
Contrast computed with a throwaway script from Tailwind oklch values (not committed).

## Research used
- none

## Risks and open questions
- Level-up at exact threshold shows no hatched segment by design.
