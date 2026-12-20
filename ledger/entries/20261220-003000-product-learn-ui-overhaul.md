# product: learn-ui-overhaul

- Role: product
- Task: Spec and mockups for a visual overhaul of the Learn page (You tab, track tabs, lesson and quiz, states).
- Branch: agent/learn-ui-overhaul
- Commit SHA(s): 21dc03d (initial); revision: pending: committed by CEO
- Status: done

## Files changed
```
Initial (21dc03d):
 docs/specs/learn-ui-overhaul.md                    |  97 ++++++++++++++
 docs/specs/mockups/README.md                       |   6 +
 .../mockups/learn-ui-overhaul/directions.html      | 149 +++++++++++++++++++++
 docs/specs/mockups/learn-ui-overhaul/lesson.html   | 115 ++++++++++++++
 docs/specs/mockups/learn-ui-overhaul/mobile.html   | 110 +++++++++++++++
 docs/specs/mockups/learn-ui-overhaul/states.html   |  61 +++++++++
 .../20261220-003000-product-learn-ui-overhaul.md   |  39 ++++++
Revision (not yet committed, no Bash): rewrote docs/specs/learn-ui-overhaul.md and the four
mockup files above, and this entry.
```

## Commands run
```
none (no Bash available) -> not run
Mockups were not opened in a browser by me; CEO or QA should open them.
```

## Revision
Human decisions applied: Path layout (B) is now the primary design; A and C kept as a "not chosen" note and the mockup direction switch removed. XP overlap found and fixed in mockups: journey stage labels were absolutely positioned two-line text under a bar with a fixed 40px bottom margin, so they overlapped the paragraph below and collided with each other and the viewport edge at narrow widths. Fix: bar and labels on their own full-width row with em-based height, all five labels only at 48rem and up, edge-aligned first and last labels, wrapping XP text. New AC 19 (no overlap or clipping 320 to 1280, large text, long values). No reading time. Level-up scale-in plus banner kept (AC 17). Containers-only restyle for About you and Your numbers (AC 25). Your numbers copy (AC 24): "of about" removed from rows (YourNumbersPanel.tsx:43, test line 81), intro and link reworded.
Director decisions: breadcrumb track name only (no "Lesson 5 of 6"); Check button inline, not sticky; dark primary button lighter existing brand teal with dark text.
ACs now 25.

## Not done / skipped
- `docs/specs/mockups/README.md` lines 28 to 30 still describe directions A/B/C; CEO should update (outside my write paths).
- No visual check of the mockups, no measured contrast ratios.

## Research used
- none (read DashboardLearn, DashboardLearnLesson, LearnYouTab, LearnTrackTab, LearnTabs, LearnLessonCard, LessonQuiz, LearnContinueButton, ProgressRing, LevelIcon, learnLevels, financial-literacy-tab spec, YourNumbersPanel and its test directly)

## Risks and open questions
- Open: (1) whole-journey milestone bar is a default taken, human did not answer; (2) confirm the three Your numbers strings in AC 24.
- Human gates touched: none expected.
- Needs researcher: tests querying old "Progress to next level" and ladder; container markup of AboutYouCtas; which brand shade matches the dark button.

## Suggested next step
- CEO commits, opens the mockups at 1280 and 390 to confirm no XP overlap, updates mockups README, then engineering-manager plans.
