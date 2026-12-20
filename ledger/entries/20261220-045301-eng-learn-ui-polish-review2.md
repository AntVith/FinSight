# eng: learn-ui-polish-review2

- Role: eng (review mode, second pass after merging origin/dev)
- Branch: agent/learn-ui-polish
- Commit SHA(s): reviewed 243fa70
- Verdict: APPROVE

## Checks
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (84 files, 694 tests)
cd frontend && npm run build -> pass (chunk size warning only)
cd frontend && npm run test:coverage -> pass; all files 96.54 stmts / 93.32 branch / 95.37 funcs / 97.37 lines; LessonResults 96.96, Dashboard.tsx 98.46, learnTabs 100
grep LessonHeader in src and e2e-visual -> no references
grep em-dash, console.log, any, export default, localStorage, fetch in touched non-test files -> none
```

## Findings
- Single h1 in lesson view (DashboardLearnLesson.tsx:87), focus on state.focusHeading kept (47-50).
- One Next lesson / Back to track: end card hidden while results show (136); results own the CTAs.
- key={lesson.id} on LessonQuiz (168); onResultsVisibleChange effect resets to false on cleanup (LessonQuiz.tsx:58-61), setter is stable.
- Level-up uses dev's motion-safe:animate-level-pop (LessonResults.tsx:185), defined in index.css; reached level tied to lesson id.
- ids unique: quiz, sources, done (LessonResults.tsx:95), read.
- Dev test edits are adaptations to results UI and class renames; no assertions dropped without equivalent.
- Per-file coverage vs origin/dev not individually diffed; overall is high, no drop observed.

## Open issues
- Spec learn-ui-polish.md still describes header disclaimer note (docs only).
