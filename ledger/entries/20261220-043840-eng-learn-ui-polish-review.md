# eng: learn-ui-polish-review

- Role: eng
- Task: Review agent/learn-ui-polish against docs/specs/learn-ui-polish.md (criteria 1-16, 18-25, 27-31)
- Branch: agent/learn-ui-polish
- Commit SHA(s): reviewed 59d6b35..0edd315
- Status: done

## Files changed
```
Review only; no product files changed. Diff reviewed: 23 frontend files, +1546/-152 (excluding ledger and docs).
```

## Commands run
```
cd frontend && npm run lint -> pass (no output)
cd frontend && npx tsc -b -> pass (no output)
cd frontend && npm test -> pass (83 files, 670 tests)
cd frontend && npm run build -> pass (only chunk-size warning)
cd frontend && npm run test:coverage -> All files 96.52 stmts / 93.09 branch; touched files 96.9-100 stmts, no drop seen
```

## Verdict: CHANGES

1. frontend/src/views/DashboardLearnLesson.tsx:101-122 (criterion 18a): the end-of-body card is always rendered. After a pass, the card shows "Next lesson" or "Back to <track>" while LessonResults also shows them, so each link appears twice. The spec requires the card to be hidden while any results block is showing. Fix: have LessonQuiz report results visibility to the view (for example an onResultsShown/onResultsHidden callback, or lift a `resultsVisible` state) and hide the card when true; reset it on retake. No test covers this. Add a view-level test: pass the quiz, then assert exactly one "Next lesson" link and one "Back to <track>" link, and that the header chip reads "Completed, N XP earned".
2. frontend/src/utils/learnTabs.ts:35 (minor, no change required if intended): nextLessonAfter returns the earliest open lesson in the track, which may precede `current`. This matches the spec wording, so leave it.

Checked and fine: focusHeading effect on the lesson route (Dashboard's h1 is not rendered there, so its focus is a no-op), the Next-month aria-disabled guard, the level-up one-shot tied to lessonId, practice snapshot (retake never calls completeLesson), the save-failed path (no XP chip or bar), key={lesson.id} resets, #done id swap, sr-only h1 on each tab, the 390 label via startsWith. No em-dashes, any, or console.log found.

## Not done / skipped
- Visual criteria 4, 5, 17, 26 not assessed (measured visually).

## Research used
- none

## Risks and open questions
- Branch coverage in LessonHeader.tsx is 75% (lines 36, 83), LessonResults 95.7%; acceptable.

## Suggested next step
- Send item 1 to the implementer, then re-review.
