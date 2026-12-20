# product: learn-ui-polish

- Role: product
- Task: Spec and HTML mockups for four UI fixes: Budgets month switcher, quiz completion state, lesson header and back navigation, removal of the "Dashboard" label and the visible tab title (sr-only h1 kept).
- Branch: agent/learn-ui-polish
- Commit SHA(s): to be filled by CEO at commit
- Status: done

## Files changed
```
to be filled by CEO at commit (git diff --stat). Files written:
docs/specs/learn-ui-polish.md
docs/specs/mockups/learn-ui-polish/README.md
docs/specs/mockups/learn-ui-polish/budgets-month-switcher.html
docs/specs/mockups/learn-ui-polish/lesson-complete.html
docs/specs/mockups/learn-ui-polish/lesson-header.html
docs/specs/mockups/learn-ui-polish/page-header.html
ledger/entries/20261220-000349-product-learn-ui-polish.md
```

## Commands run
```
none (no Bash). Mockups not opened in a browser; not visually verified.
```

## Not done / skipped
- `docs/specs/mockups/README.md` not updated (no edit tool); the folder has its own README. CEO may add a section.
- No code, tests, or openapi touched.

## Research used
- none (own Grep and Read of the listed views, components, and tests)

## Revision after human feedback
- page-header.html and spec item 4 now remove both the "Dashboard" label and the large visible title. Each tab keeps one sr-only h1 (focus target preserved); lesson routes keep the visible lesson title as the only h1. No tab needs a visible title (shared header holds no control). Criteria renumbered: 27 to 31 cover the title, 32 is general. Existing tests asserting the heading: App.test.tsx about lines 139 to 154 (should still pass unchanged).

## Risks and open questions
- No human gates expected. Open: wrong-answer reveal policy, next-lesson ordering, whether the mobile Menu shows the current tab name, focus handling when the lesson view owns the h1.

## Suggested next step
- Run `researcher` on DashboardSubNav and heading and focus handling in Dashboard.tsx, then `engineering-manager` in plan mode against the spec.
