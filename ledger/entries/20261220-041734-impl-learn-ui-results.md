# impl: learn-ui-results

- Role: impl
- Task: Step D of learn-ui-polish: quiz results block (LessonResults), nextLessonAfter, view wiring
- Branch: agent/learn-ui-polish
- Commit SHA(s): b26dd36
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
- No separate LessonResults test file; it is covered through LessonQuiz and view tests.
- "Review a lesson" secondary on the last lesson not added; "Back to <track>" is the secondary.
- End-of-body card does not yet show "Next lesson" after completion (criterion 25, not in step D scope).
- Next lesson label is not shortened at 390 (wraps instead).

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
