# product: learn-ui-polish

- Role: product
- Task: Spec and HTML mockups for four UI fixes: Budgets month switcher, quiz completion state, lesson header and back navigation, removal of the "Dashboard" eyebrow.
- Branch: agent/learn-ui-polish
- Commit SHA(s): bbc505f (docs(spec): learn ui polish with mockups)
- Status: done

## Files changed
```
docs/specs/learn-ui-polish.md                      | 132 +++++++++++++++++++++
 docs/specs/mockups/README.md                       |   6 +
 docs/specs/mockups/learn-ui-polish/README.md       |   8 ++
 .../learn-ui-polish/budgets-month-switcher.html    |  69 +++++++++++
 .../mockups/learn-ui-polish/lesson-complete.html   |  94 +++++++++++++++
 .../mockups/learn-ui-polish/lesson-header.html     |  80 +++++++++++++
 .../specs/mockups/learn-ui-polish/page-header.html |  48 ++++++++
 7 files changed, 437 insertions(+)
```

## Commands run
```
none (no Bash). Mockups not opened in a browser; not visually verified.
```

## Not done / skipped
- Mockups README section and the XP typo were fixed by the CEO at commit.
- Known typo in `lesson-complete.html` state 1 light: "20 of 20 XP to Seedling" should read "10 of 20 XP".
- No code, tests, or openapi touched.

## Research used
- none (own Grep and Read of the listed views and components)

## Risks and open questions
- No human gates expected. Heading ownership on lesson routes needs a researcher look at `Dashboard.tsx`. Confirm no test asserts the "Dashboard" label. Wrong-answer reveal policy and next-lesson ordering are open in the spec.

## Suggested next step
- Run `researcher` on heading and focus handling in `Dashboard.tsx`, then `engineering-manager` in plan mode against the spec.
