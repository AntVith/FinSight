# impl: learn-ui-shots

- Role: impl
- Task: Step E of learn-ui-polish: visual scenarios, hand-measured contrast, 390 checks
- Branch: agent/learn-ui-polish
- Commit SHA(s): b095f07 (start cf93cb2)
- Status: done

## Files changed
```
 frontend/e2e-visual/fixtures.mjs  | 21 +++++++++
 frontend/e2e-visual/scenarios.mjs | 91 ++++++++++++++++++++++++++++++++++++++-
 2 files changed, 111 insertions(+), 1 deletion(-)
```
Harness gap fixed: GET /api/profile was unmocked (all dashboard scenarios failed on it); fixture returns a completed profile, no prompt.

## Commands run
```
npm run shots -- --only budgets- -> pass (10 runs ok)
npm run shots -- --only lesson -> pass (0 FAIL; no overflow, no console errors)
npm run lint -> pass
npx tsc -b -> pass
```
Scenarios (each also -dark, 1280 and 390): budgets-latest-focus, budgets-earlier-focus, lesson-header-money, lesson-header-taxes, lesson-header-completed, lesson-results-pass, -level-up, -partial, -practice, -save-failed, -last-lesson, chrome-sheet-lesson (390 only). PNGs copied to scratchpad e2e-shots/, not committed.

## Measurements (temporary probe script, not committed; computed ratios, composited bg)
| Item | Light | Dark | Need |
|---|---|---|---|
| Switcher Previous text | 17.75 | 16.13 | 4.5 |
| Switcher Next (disabled) text | 6.87 | 9.96 | 4.5 |
| Switcher border vs surface | 2.49 FAIL | 4.16 | 3 |
| Switcher focus ring (3px) | 5.34 | 13.96 | 3 |
| Results Correct tag text | 10.85 | 9.77 | 4.5 |
| Not quite tag text / border | 8.73 / 3.20 | 10.56 / 8.31 | 4.5 / 3 |
| Amber hint "Re-read" text | 7.58 | 6.82 | 4.5 |
| Save-fail amber note text / border | 8.73 / 3.06 | 12.70 / 9.43 | 4.5 / 3 |
| +XP chip text | 10.85 | 9.77 | 4.5 |
| Hatched stripe A vs track / A vs B | 6.66 / 4.89 | 8.12 / 6.37 | 3 |
| Hatched stripe B vs track | 1.36 | 1.27 | (text also conveys) |
| Level bar track border | 1.49 | 2.35 | 3 (non-text) |
| Header chip text | 10.85 to 16.28 | 11.68 to 13.33 | 4.5 |
| Header meta note text | 6.92 | 5.64 | 4.5 |

390: no horizontal overflow on budgets, lesson (all states), overview, learn (harness check plus scrollWidth 390). Sub-nav label right edge: Budgets 103, Learn 86, Overview 112 px vs Update data left edge 238 px: fits with 125+ px spare.

## Defects found (not fixed)
1. DashboardBudgets switcher border (gray-400 on light surface) is 2.49:1, under 3:1 (criterion 4). /dashboard/budgets, 1280 and 390, light. Shot: budgets-latest-focus-1280.png.
2. No focus-visible style on lesson header breadcrumb links, progress step links, "Go to the quiz" CTA (LessonHeader.tsx crumbLink, LessonProgressSteps.tsx, DashboardLearnLesson.tsx). Falls back to the UA outline, measured 1.06:1 against the surface in dark (invisible). /dashboard/learn/debit-vs-credit, 1280 and 390, dark mainly. Criterion 26.
3. Lesson header disclaimer note has no border (bg-slate-100 only; spec says bordered note, 3:1). Header neutral chips borders 1.42 (light) / 2.66 (dark), under 3:1. Same route, all viewports.
4. Level-up result: bar shows empty with "0 of 40 XP" and no hatched segment (added XP belongs to the previous level). Minor; lesson-results-level-up-1280.png.
5. Level-up and results shots show the header chip "Completed, N XP earned" plus the end card "You finished this lesson" right after a first pass (state updates in place). Likely intended; noted for design review.

## Not done / skipped
- Separate menu-open-at-390 scenario beyond chrome-sheet-lesson: current-tab label is always visible beside Update data, so not needed.

## Research used
- none

## Risks and open questions
- Focus ring ratios for defect 2 are for the UA default outline as reported by getComputedStyle; real rendering may differ slightly.

## Suggested next step
- Send defects 1 to 3 to the owning implementers.
