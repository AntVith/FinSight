# product: spec-revisions-mint-account-menu

- Role: product
- Task: Revise landing-redesign and overview-redesign specs and all mockups for mint accent, restored Update data button, account menu, and headline options
- Branch: agent/landing-overview-redesign
- Commit SHA(s): d9fabca (start 424ada3)
- Status: done

## Files changed
```
 docs/specs/landing-redesign.md                     |  88 +++++++++---
 docs/specs/mockups/README.md                       |  20 +--
 docs/specs/mockups/landing-redesign/headlines.html |  56 ++++++++
 .../mockups/landing-redesign/landing-mobile.html   |  54 ++++----
 docs/specs/mockups/landing-redesign/landing.html   |  56 ++++----
 .../mockups/overview-redesign/chrome-states.html   | 153 +++++++++++++++++++++
 .../mockups/overview-redesign/overview-empty.html  |  69 ++++++++--
 .../overview-redesign/overview-loading.html        |  35 ++++-
 .../mockups/overview-redesign/overview-mobile.html | 114 +++++++++++----
 .../overview-redesign/overview-over-budget.html    | 111 ++++++++++++---
 docs/specs/mockups/overview-redesign/overview.html | 143 ++++++++++++++-----
 docs/specs/overview-redesign.md                    | 142 ++++++++++++++++---
 ledger/CURSOR                                      |   4 +-
 13 files changed, 848 insertions(+), 197 deletions(-)
```

## Commands run
```
none (no Bash). Contrast ratios in the specs were computed by hand from the hex values using the WCAG relative luminance formula; no tool re-check was possible.
```

## Not done / skipped
- Mockups were not opened in a browser by this agent; verify visually (Playwright screenshots) before approving.
- Dark-mode mockups not produced (spec describes dark tokens only).

## Research used
- Direct reads, no researcher: Dashboard.tsx (handleUpdateData, useSyncRateLimit use), hooks/useSyncRateLimit.ts, DashboardSubNav.tsx, Navbar.tsx, index.css brand tokens. Finding: the Update data button currently lives in the Dashboard.tsx page header block under the tab strip, not inside DashboardSubNav; the CEO brief placed it in the tab row, so the spec flags this as a small move.

## Risks and open questions
- Mint tokens recolor the whole app via index.css brand tokens; white-on-brand fills and purple gradients need an audit.
- Account menu must reuse the existing logout handler; any AuthContext or token change is a human gate and out of scope.
- Subheads avoid "automatic" and "in minutes" (sync is manual and hourly; no verifiable timing).
- Open: headline pick, avatar glyph vs initials, static "Updating…" label, Update data placement confirmation.

## Suggested next step
- Human reviews mockups (headlines.html, chrome-states.html first) and picks a headline; then hand specs to engineering.
