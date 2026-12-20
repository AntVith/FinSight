# product: learn-ui-polish-review

- Role: product
- Task: Product review of learn-ui-polish at 0edd315 against the spec and mockups; verdict CHANGES
- Branch: agent/learn-ui-polish
- Commit SHA(s): to be filled by CEO
- Status: done

## Files changed
```
to be filled by CEO (written: docs/specs/learn-ui-polish.md, this entry)
```

## Commands run
```
none (no Bash). Read the spec, 3 implementer entries, 12 screenshots (pass, level-up, partial, practice, save-failed, last-lesson, budgets, header; light/dark, 1280/390).
```

## Verdict: CHANGES
Must-fix
1. Duplicate next steps. /dashboard/learn/<lesson>, 1280 and 390, light and dark, pass, practice, last-lesson, save-failed states: end card "You finished this lesson" (with Next lesson or Back to track) sits above the quiz, and the results block repeats Next lesson and Back to track below. Header chip "Completed" and the filled Done step add a third signal. Fix: hide the end card while a results block shows (new criterion 18a). Files: views/DashboardLearnLesson.tsx:98 area.
2. Copy "Practice only, no XP added." at components/LessonResults/LessonResults.tsx:127 and its named exception in the copy test. Change to "Practice run, no XP added." and remove the exception (spec reworded, criteria 13 and 18).

Nice-to-have
3. Results card and level card are full width while the end card and body are max-w-prose; ragged right edges at 1280 (lesson-results-pass-1280.png).
4. Level-up card is a quiet tinted strip below the summary; consider more presence (larger icon, above the per-question list is already done). Acceptable as is, motion rules apply.
5. At exact-threshold level-up the bar is empty with "just reached" (390 dark); clear text, fine.
6. Practice mode action label "Retake again" differs from "Retake for practice (no XP)"; harmless, keep.

## Judged fine
- Budgets switcher: Previous clearly visible in dark and light, chevrons, dashed Next with helper text, fits at 390.
- Header: single visible h1, breadcrumb, chips, bordered note, steps; 390 back control; body line length good.
- Partial state: amber "Not quite" tag plus text, no answer reveal, disabled "Check answers again". Save-failed: alert with Try again, no XP chip, Back to track only.
- No streak, urgency, loss or upsell copy found in the states viewed.
- Page title and Dashboard label removed; sr-only h1 present at Dashboard.tsx:320 and 282.

## Not done / skipped
- Did not read every component line by line; judged from screenshots and targeted greps. Dashboard tab screenshots at 1280 other than budgets not opened.

## Research used
- none

## Risks and open questions
- Spec edits made: practice wording, hidden end card, criterion 18a, Review edits section.

## Suggested next step
- Implementer applies must-fix 1 and 2 (with tests for 18a), then re-run screenshots for pass and practice states.
