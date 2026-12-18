# product: colors-subheads-checkin-line

- Role: product
- Task: revise landing and overview specs and mockups: ten accent colors, subhead options and accounts-to-one-view visual, check-in line at the top of Overview
- Branch: agent/landing-overview-redesign
- Commit SHA(s): af18640 (start 8752324)
- Status: done

## Files changed
```
 docs/specs/landing-redesign.md                     | 194 ++++++++-------
 docs/specs/mockups/README.md                       |  28 ++-
 docs/specs/mockups/colors/colors.html              | 163 ++++++++++++
 docs/specs/mockups/colors/landing-lagoon.html      |   4 +
 docs/specs/mockups/colors/landing-plum.html        |   4 +
 docs/specs/mockups/colors/landing-violet.html      |   4 +
 docs/specs/mockups/colors/overview-lagoon.html     |   4 +
 docs/specs/mockups/colors/overview-plum.html       |   4 +
 docs/specs/mockups/colors/overview-violet.html     |   4 +
 .../mockups/landing-redesign/landing-mobile.html   |  57 ++++-
 docs/specs/mockups/landing-redesign/landing.html   |  59 ++++-
 docs/specs/mockups/landing-redesign/subheads.html  |  70 ++++++
 .../mockups/overview-redesign/chrome-states.html   |  10 +-
 .../overview-redesign/overview-checkin-states.html |  77 ++++++
 .../mockups/overview-redesign/overview-empty.html  |   6 +-
 .../overview-redesign/overview-loading.html        |   8 +-
 .../mockups/overview-redesign/overview-mobile.html |  36 ++-
 .../overview-redesign/overview-over-budget.html    |  31 ++-
 docs/specs/mockups/overview-redesign/overview.html |  55 ++++-
 docs/specs/overview-redesign.md                    | 273 ++++++++++++++-------
 20 files changed, 848 insertions(+), 243 deletions(-)
```

## Commands run
```
none (no Bash). Contrast ratios were computed by hand from the WCAG formula; colors.html recomputes them in the browser.
```

## Not done / skipped
- Pages were not opened in a browser, so layout, the in-page contrast numbers, and the ?accent= preview are unchecked.
- colors/landing-<name>.html and overview-<name>.html are thin iframe wrappers using ?accent=, not physical copies (no shell to copy files).
- headlines.html not updated (headline is locked).

## Research used
- none

## Risks and open questions
- Contrast figures are hand-computed; verify against colors.html when opened.
- Human decision: browser localStorage for last-visit timestamps (CLAUDE.md names tokens only, but it is a new localStorage use); server-side column would be a migration gate.
- Open: accent color, subhead pick, check-in source (recommend deterministic), storage, visit definition.

## Suggested next step
- Human reviews colors.html, subheads.html, overview-checkin-states.html and answers the open questions.
