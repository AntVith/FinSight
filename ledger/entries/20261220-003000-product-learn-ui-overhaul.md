# product: learn-ui-overhaul

- Role: product
- Task: Spec and mockups for a visual overhaul of the Learn page (You tab, track tabs, lesson and quiz, states).
- Branch: agent/learn-ui-overhaul
- Commit SHA(s): pending: committed by CEO
- Status: done

## Files changed
```
docs/specs/learn-ui-overhaul.md (new)
docs/specs/mockups/learn-ui-overhaul/directions.html (new)
docs/specs/mockups/learn-ui-overhaul/lesson.html (new)
docs/specs/mockups/learn-ui-overhaul/mobile.html (new)
docs/specs/mockups/learn-ui-overhaul/states.html (new)
ledger/entries/20261220-003000-product-learn-ui-overhaul.md (new)
```
Written without Bash, so no `git diff --stat`; the CEO should replace this with real output after committing. Base SHA given: cb9895cd222d571237a6713ab7694b71ee74d1f4.

## Commands run
```
none (no Bash available) -> not run
Mockups were not opened in a browser by me; CEO or QA should open them.
```

## Not done / skipped
- `docs/specs/mockups/README.md` not updated (outside my allowed write paths); CEO should add a learn-ui-overhaul entry.
- No visual check of the mockups, no measured contrast ratios.

## Research used
- none (read DashboardLearn, DashboardLearnLesson, LearnYouTab, LearnTrackTab, LearnTabs, LearnLessonCard, LessonQuiz, LearnContinueButton, ProgressRing, LevelIcon, learnLevels, and financial-literacy-tab spec directly)

## Risks and open questions
- 23 acceptance criteria; 8 open questions in the spec (direction, journey bar, reading time, breadcrumb count, sticky mobile button, dark primary button, level-up animation, scope of inner panels).
- Human gates touched: none expected.
- Existing tests may query the old "Progress to next level" bar and the ladder; needs researcher lookup.

## Suggested next step
- Human picks a direction (A recommended) and answers the open questions, then engineering-manager plans.
