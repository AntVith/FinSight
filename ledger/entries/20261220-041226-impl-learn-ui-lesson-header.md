# impl: learn-ui-lesson-header

- Role: impl
- Task: Step C of learn-ui-polish: lesson header, breadcrumb, chips, meta line, progress steps, quiz anchor
- Branch: agent/learn-ui-polish
- Commit SHA(s): 94aede8
- Status: done

## Files changed
```
 .../components/LessonHeader/LessonHeader.test.tsx  | 74 ++++++++++++++++
 .../src/components/LessonHeader/LessonHeader.tsx   | 99 ++++++++++++++++++++++
 .../LessonProgressSteps.test.tsx                   | 20 +++++
 .../LessonProgressSteps/LessonProgressSteps.tsx    | 36 ++++++++
 frontend/src/views/DashboardLearnLesson.test.tsx   | 36 ++++++--
 frontend/src/views/DashboardLearnLesson.tsx        | 65 ++++++++------
 6 files changed, 299 insertions(+), 31 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (81 files, 640 tests)
```

## Not done / skipped
- Old "Lesson completed. You earned N XP." paragraph kept in place; step D owns the results text.
- Results actions slot not built; the end-of-lesson card only has "Go to the quiz".

## Research used
- none

## Risks and open questions
- Breadcrumb is one DOM tree; Learn, separators and current lesson are hidden below sm via CSS, track link doubles as the 44px back control.
- Focus effect reads location.state.focusHeading; the sender (step D/E) must pass it.
- Step 3 Done is an anchor to #done only when completed; no element has id="done" yet.
- The not-found heading is now an h1.

## Suggested next step
- Step D edits DashboardLearnLesson.tsx for results actions.
