# impl: learn-ui-results

- Role: impl
- Task: Step D of learn-ui-polish: quiz results block (LessonResults), nextLessonAfter, view wiring
- Branch: agent/learn-ui-polish
- Commit SHA(s): b26dd36, a5921c5, 10fccf4
- Status: done

## Files changed
```
 .../LearnContinueButton.test.tsx                   |  27 +++
 .../LearnContinueButton/LearnContinueButton.tsx    |  17 +-
 .../src/components/LessonQuiz/LessonQuiz.test.tsx  | 201 ++++++++++++++--
 frontend/src/components/LessonQuiz/LessonQuiz.tsx  | 149 ++++++++----
 .../src/components/LessonResults/LessonResults.tsx | 255 +++++++++++++++++++++
 frontend/src/utils/learnTabs.test.ts               |  25 +-
 frontend/src/utils/learnTabs.ts                    |  13 ++
 frontend/src/views/DashboardLearnLesson.test.tsx   | 100 +++++++-
 frontend/src/views/DashboardLearnLesson.tsx        |  44 ++--
 9 files changed, 742 insertions(+), 89 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (660 tests)
cd frontend && npm run build -> pass (chunk size warning only)
```

## Not done / skipped
- No separate LessonResults test file; covered through LessonQuiz and view tests.

## Feedback round 1 (done in a5921c5)
- Criterion 25: end card shows "Next lesson" after completion, else Back to the track.
- Last lesson follows the mockup: Back to You, Review a lesson (track tab), Retake; no Back to track there.
- 390px: "Next lesson" shows short, full title kept in the accessible name via max-sm:sr-only suffix.
- Copy test: named exception for "Practice only, no XP added" (spec criteria 13 vs 18 conflict; product to fix wording).
- Checks re-run: lint, tsc -b, build pass; npm test pass (663 tests).

## Feedback round 1 (review), fixed in 10fccf4
1. End card hidden while results show (LessonQuiz onResultsVisibleChange, resets on retake/unmount); view tests: single Next lesson and Back to track, chip kept, end card returns when not showing.
2. "Practice run, no XP added."; named exception removed from the copy test.
3. Quiz section now max-w-prose so results align with body and end card; 390 unchanged.
4. Level card: 72px icon, xl heading, 2px accent border; motion-safe only.
5. Left as is: Retake again, nextLessonAfter.
Checks: lint, tsc -b, build pass; npm test pass (673 tests); npm run shots -- --only lesson pass, PNGs copied to scratchpad e2e-shots.
Eyeballed pass, level-up at 1280 and practice at 390: one set of actions under the results, no end card above the quiz, level card and results share the prose column, practice shows "Practice run, no XP added." with an unhatched bar, actions stack full width at 390.

## Research used
- none

## Risks and open questions
- Spec says "Practice only, no XP added" (criterion 13) but criterion 18 bans "only"; kept the mandated phrase, the copy test bans "only" elsewhere.
- The existing top saveError alert is hidden once a pass was attempted on the page; the results block shows the alert with Try again instead.
- LearnContinueButton keeps px-3 py-1.5 text-sm because DashboardLearn.test.tsx asserts them.
- LessonQuiz now needs many props from the view; hatched bar uses --color-brand-* theme vars, check visually.
- Done step link: id="done" is on the results summary, or on the quiz h2 before any check.

## Suggested next step
- Step E / visual check of results states in light, dark and 390.

## QA feedback (round 2), fixed in 0a4cc4b
- Added a view test for onRetrySave: Try again calls completeLesson with the lesson id and the alert clears once saved.
- Coverage DashboardLearnLesson.tsx: statements 100, functions 100, lines 100 (branches 92.68).
- Checks: lint, tsc -b, build pass; npm test pass (757 tests); test:coverage pass (757). One earlier full run showed 5 failures in AccountMenu and DashboardTransactions tests (unrelated files, tree otherwise clean); two reruns were green, so likely a flake under load.
