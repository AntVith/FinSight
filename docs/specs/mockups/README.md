# Mockups

Static HTML, no server, no network. Open any file directly in a browser. Demo numbers only. These are design references, not pixel specs, and they are not shipped in the app bundle.

## landing-redesign/ (spec: `docs/specs/landing-redesign.md`)
- `landing.html`: desktop 1280. Scroll the page: headline and product frame fade in, then the product tour pins to the screen and swaps panels as you scroll (Connect with a Plaid Link style modal, Plan, Search, Grow, Understand). Click a step to jump. Honors reduced motion.
- `landing-mobile.html`: 390 wide. Same story with a tab strip instead of the pinned tour.

## overview-redesign/ (spec: `docs/specs/overview-redesign.md`)
- `overview.html`: desktop 1280. KPI strip, Net worth, Budgets next to Spending by month with category drill-in, Insights.
- `overview-mobile.html`: 390 wide, single column with a bottom tab bar (see Recommended extras).
- `overview-empty.html`: new user with no linked account.
- `overview-loading.html`: loading skeleton.
- `overview-over-budget.html`: two categories over budget, alert banner, projected overshoot.

The legacy `landing-overview-redesign/` mockups are superseded and left in place.
