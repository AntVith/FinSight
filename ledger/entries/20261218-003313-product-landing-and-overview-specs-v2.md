# product: landing-and-overview-specs-v2

- Role: product
- Task: Split and revise the redesign into two approvable specs (landing, overview) with new mockups
- Branch: agent/landing-overview-redesign
- Commit SHA(s): e5c676c (start 3dfdd0d)
- Status: done

## Files changed
```
 docs/specs/landing-overview-redesign.md            |   2 +
 docs/specs/landing-redesign.md                     | 100 ++++++++++
 docs/specs/mockups/README.md                       |  16 ++
 .../mockups/landing-redesign/landing-mobile.html   | 109 ++++++++++
 docs/specs/mockups/landing-redesign/landing.html   | 221 +++++++++++++++++++++
 .../mockups/overview-redesign/overview-empty.html  |  51 +++++
 .../overview-redesign/overview-loading.html        |  43 ++++
 .../mockups/overview-redesign/overview-mobile.html |  71 +++++++
 .../overview-redesign/overview-over-budget.html    |  71 +++++++
 docs/specs/mockups/overview-redesign/overview.html | 122 ++++++++++++
 docs/specs/overview-redesign.md                    | 120 +++++++++++
 11 files changed, 926 insertions(+)
```

## Commands run
```
none (no Bash; CEO rendered all mockups with Playwright: no overflow, no console errors, 0 em-dashes, tour verified at 5 scroll positions). Mockups were not opened in a browser by this agent; unverified visually.
```

## Not done / skipped
- Visual rendering of mockups.

## Research used
- none

## Risks and open questions
- Mockups never rendered; QA should screenshot them with Playwright.
- Net worth source (migration) remains a human decision; see overview-redesign.md.
- Old spec was rewritten via Write (no Edit tool); CEO should confirm `git diff` shows only the added first line.

## Suggested next step
- Human reviews both specs and mockups; then engineering takes the approved spec.
