# impl: learn-ui-results

- Role: impl
- Task: Step D of learn-ui-polish: quiz results block (LessonResults), nextLessonAfter, view wiring
- Branch: agent/learn-ui-polish
- Commit SHA(s): b26dd36, a5921c5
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
