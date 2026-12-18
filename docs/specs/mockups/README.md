# Mockups

Static HTML, no server, no network, system fonts, inline CSS and JS. Open any file directly in a browser. Demo numbers only. These are design references, not pixel specs, and they are not shipped in the app bundle.

Accent is mint. Tokens (accent, on-accent, accent-strong, accent-soft, accent-tint, accent-ink) and contrast ratios are defined in `docs/specs/overview-redesign.md`. Budget status uses neutral, amber, and red; there is no green.

## landing-redesign/ (spec: `docs/specs/landing-redesign.md`)
- `landing.html`: desktop 1280. Scroll the page: headline and product frame fade in, then the product tour pins to the screen and swaps panels as you scroll (Connect with a Plaid Link style modal, Plan, Search, Grow, Understand). Click a step, or focus it and press Enter, to jump. Honors reduced motion. Hero uses the top-ranked headline.
- `landing-mobile.html`: 390 wide. Same story with a mint tab strip instead of the pinned tour.
- `headlines.html`: all 14 headline options, each shown as a hero (headline, recommended subhead, both buttons) so they can be compared by eye. The top 3 carry a rank badge.

## overview-redesign/ (spec: `docs/specs/overview-redesign.md`)
- `overview.html`: desktop 1280. Top bar with the account menu (click the round icon: opens, closes on Escape or outside click, arrow keys work), sub-header row with tabs and the Update data button (click it to see the busy then cooling down states), KPI strip, Net worth, Budgets next to Spending by month with category drill-in, Insights.
- `overview-mobile.html`: 390 wide, same chrome with the account menu and Update data in the sub-header row, single column, bottom tab bar (see Recommended extras).
- `overview-empty.html`: new user with no linked account; Update data disabled.
- `overview-loading.html`: loading skeleton.
- `overview-over-budget.html`: two categories over budget, alert banner, projected overshoot, and a design note panel showing the status palette.
- `chrome-states.html`: reference sheet for the dashboard chrome. Update data idle, busy, cooling down (desktop and mobile); account menu closed (rest, hover, focus) and open on desktop and mobile; an annotated "future slots" menu (Profile, Settings, Connected banks, Theme) that is not part of the real build; interaction rules.

The legacy `landing-overview-redesign/` mockups are superseded and left in place (they still use the old blue).
