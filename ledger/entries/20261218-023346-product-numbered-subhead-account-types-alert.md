# product: numbered-subhead-account-types-alert

- Role: product
- Task: Numbered subhead variations, all four account types in the landing hero visual, over-budget alert inside the check-in card, mockups README refresh
- Branch: agent/landing-overview-redesign
- Commit SHA(s): e4dd363 (start 05f166a)
- Status: done

## Files changed
```
 docs/specs/landing-redesign.md                     | 115 ++++++---
 docs/specs/mockups/README.md                       |  16 +-
 .../mockups/landing-redesign/landing-mobile.html   |  51 ++--
 docs/specs/mockups/landing-redesign/landing.html   |  56 +++--
 docs/specs/mockups/landing-redesign/subheads.html  | 270 +++++++++++++--------
 .../overview-redesign/overview-checkin-states.html |   2 +-
 .../overview-redesign/overview-over-budget.html    | 169 ++++++++++---
 docs/specs/overview-redesign.md                    |  93 +++++--
 8 files changed, 546 insertions(+), 226 deletions(-)
```

## Commands run
```
none (no Bash). Mockups were not opened in a browser; contrast figures are worked by hand.
```

## Not done / skipped
- `overview-checkin-states.html` rules list still says the separate red banner stays below the tiles (stale after this change); not in the listed scope, so left for the CEO to approve a one-line edit.
- No screenshots of the mockups; layout of the giant numeral and the four-group flow visual should be checked in a browser or Playwright.

## Research used
- none (read AccountCard.tsx, DashboardAccounts.tsx, FinancialSummary.tsx, backend/internal/plaid/plaid.go, backend/openapi.yaml directly with Grep)

## Risks and open questions
- Link requests only the Plaid transactions product, so investment and loan balances need engineering confirmation before the hero caption ships as written. Requesting more products would be a Plaid gate; not proposed.
- Open: confirm subhead layout (c recommended, a fallback); keep or drop the "N budgets are over" sentence clause while the alert row shows.
- No human gate touched by these specs under the recommended options.

## Suggested next step
- Human reviews subheads.html, landing.html, and overview-over-budget.html, picks the subhead, then engineering gets both specs.
