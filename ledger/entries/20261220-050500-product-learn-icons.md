# product: learn-icons

- Role: product
- Task: Spec and visual mockups for original leaf-buddy level icons (9 levels), with a trademark distinctness note for the "Groot as inspiration" request
- Branch: agent/learn-stages
- Commit SHA(s): pending: committed by CEO
- Status: done

## Files changed
```
 docs/specs/learn-icons.md                 | 113 +++++++++++
 docs/specs/mockups/learn-icons/README.md  |   7 +
 docs/specs/mockups/learn-icons/index.html | 313 ++++++++++++++++++++++++++++++
 3 files changed, 433 insertions(+)
```

## Commands run
```
none (no Bash available to this role)
```

## Not done / skipped
- Mockup not opened in a browser by me (no Bash); a human or QA should open it and check rendering in light and dark.
- Contrast ratios computed by hand; QA to re-verify from screenshots.

## Research used
- none (read LevelIcon.tsx, its test, AccountMenu badge, learnLevels ids, learn-stages spec)

## Risks and open questions
- Trademark: Groot is Marvel/Disney IP; spec uses an original design and requires a human look at final art.
- Icon becomes aria-hidden, so the AccountMenu badge needs sr-only level text.
- Open: art sign-off, idle sway yes/no, character name not in UI.

## Suggested next step
- Human opens docs/specs/mockups/learn-icons/index.html, answers open questions 1 and 2, then CEO routes to engineering-manager.
