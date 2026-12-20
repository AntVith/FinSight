# product: learn-ui-polish-review2

- Role: product
- Task: second-pass review of the merged branch (screenshots) and spec alignment to the shipped design
- Branch: agent/learn-ui-polish
- Commit SHA(s): to be filled by CEO
- Status: done
- Verdict: APPROVE (no must-fix; 3 nice-to-have)

## Files changed
```
docs/specs/learn-ui-polish.md
ledger/entries/20261220-045301-product-learn-ui-polish-review2.md
(to be filled by CEO from git diff --stat)
```

## Commands run
```
none (no Bash). Read merge ledger, spec, and 8 merged-app screenshots (lesson header money 1280/390, completed dark 390, pass 1280, partial dark 390, level-up dark 1280, budgets latest dark 390, budgets earlier dark 1280); Read DashboardLearnLesson.tsx lines 70-130.
```

## Not done / skipped
- Did not open every screenshot variant (-dark vs light for each state, taxes, practice, save-failed, last-lesson); judged from the representative set above. QA should confirm those.

## Research used
- none

## Risks and open questions
- Nice-to-have 1: "Sources (n)" wraps alone at 390 and carries px-1, so it sits indented from the left edge (DashboardLearnLesson.tsx:100-107). Drop px-1 or use -ml-1.
- Nice-to-have 2: stamp shows ISO date "last reviewed 2026-12-18"; a friendly date reads better.
- Nice-to-have 3: at 390 the chip row takes three lines; acceptable.
- Spec criterion 18 scoped to UI copy because lesson body content contains "only".

## Suggested next step
- QA on remaining screenshot variants; CEO commits spec and entry.
