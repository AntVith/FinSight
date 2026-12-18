# Mockups

Static HTML, no server, no network, system fonts, inline CSS and JS. Open any file directly in a browser. Demo numbers only. These are design references, not pixel specs, and they are not shipped in the app bundle.

Accent color: Lagoon teal, locked by the human. Every mockup uses CSS custom properties for the accent in one `:root` block per file, so a later change is a one-block edit. The token set (accent, on-accent, accent-strong, accent-soft, accent-tint, accent-ink, accent-dark, on-accent-dark), computed contrast ratios, and the status-color distinguishability check are in `docs/specs/overview-redesign.md`. Budget status uses neutral, amber, and red; there is no green. The headline "Personal finance, simplified." is also locked.

## landing-redesign/ (spec: `docs/specs/landing-redesign.md`)
- `landing.html`: desktop 1280. Scroll the page: headline, the three-beat subhead (variant 7), and the accounts-to-one-view visual fade in (a checking account, a credit card, and savings feed one FinSight card through animated dashed wires), then the product shot, then the product tour pins to the screen and swaps panels as you scroll (Connect with a Plaid Link style modal, Plan, Search, Grow, Understand). Click a step, or focus it and press Enter, to jump. Honors reduced motion.
- `landing-mobile.html`: 390 wide. Same story with the accounts row converging downward and an accent tab strip instead of the pinned tour. The header has the Menu button (left of the logo): tap it to open the sheet with What it does, Security, Questions, and Sign in. Closes on X, tap outside, Escape, or a link tap.
- `subheads.html`: the locked headline shown once per subhead variant (eight): option 3 verbatim, then seven takes on the three-beat idea in different layouts, with ranks on the top 3 and a 390 wide preview of the recommendation.

## overview-redesign/ (spec: `docs/specs/overview-redesign.md`)
- `overview.html`: desktop 1280. Top bar with the account menu (click the round icon: opens, closes on Escape or outside click, arrow keys work), sub-header row with tabs and the Update data button (click it to see the busy then cooling down states), the check-in line above the KPI tiles (click Details to expand), KPI strip, Net worth, Budgets next to Spending by month with category drill-in, Insights.
- `overview-mobile.html`: 390 wide, single column. Interactive header: tap Menu (left of the logo) to open the view sheet, tap the account icon for the account menu, tap Update data for the busy and cooldown states. There is no bottom tab bar and no tab strip on mobile.
- `mobile-nav.html`: reference sheet for mobile navigation: dashboard menu closed, open with Overview current, open with Budgets current, the landing menu open, and the interaction rules table (placement, closing, focus trap, ARIA).
- `overview-checkin-states.html`: the check-in line in every state: collapsed, expanded, first visit ("Today"), loading, failure, mobile, plus the sentence rules.
- `overview-empty.html`: new user with no linked account; Update data disabled; check-in line hidden (annotated).
- `overview-loading.html`: loading skeleton including the check-in line.
- `overview-over-budget.html`: two categories over budget, check-in line reading "2 budgets are over", alert banner, projected overshoot, and a design note panel showing the status palette.
- `chrome-states.html`: reference sheet for the dashboard chrome. Update data idle, busy, cooling down (desktop and mobile); account menu closed (rest, hover, focus) and open on desktop and mobile; an annotated "future slots" menu that is not part of the real build; interaction rules.

## How to review
- Landing at 1280 and 390: `landing.html`, `landing-mobile.html`, and the variants in `subheads.html`.
- Overview at 1280: `overview.html` plus the state files above. At 390: `overview-mobile.html` with the menu closed and open, and `mobile-nav.html`.

The legacy `landing-overview-redesign/` mockups, if present in an older checkout, are superseded.
