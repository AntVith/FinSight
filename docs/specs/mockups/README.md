# Mockups

Static HTML, no server, no network, system fonts, inline CSS and JS. Open any file directly in a browser. Demo numbers only. These are design references, not pixel specs, and they are not shipped in the app bundle.

Accent color: Lagoon teal, locked by the human. Every mockup uses CSS custom properties for the accent in one `:root` block per file, so a later change is a one-block edit. The token set (accent, on-accent, accent-strong, accent-soft, accent-tint, accent-ink, accent-dark, on-accent-dark), computed contrast ratios, and the status-color distinguishability check are in `docs/specs/overview-redesign.md`. Budget status uses neutral, amber, and red; there is no green. The headline "Personal finance, simplified." is also locked.

## landing-redesign/ (spec: `docs/specs/landing-redesign.md`)
- `landing.html`: desktop 1280. Scroll the page: headline, the numbered subhead (variation c: a giant lagoon "1" beside three stacked lines, block centered as a unit), and the accounts-to-one-view visual fade in. The visual shows four labeled groups (Cash, Investments, Credit, Loans, seven sample accounts) feeding one FinSight card through animated dashed wires, with the net worth split into what you own and what you owe, a caption, and fine print on what net worth includes. Then the product shot, then the product tour pins to the screen and swaps panels as you scroll (Connect with a Plaid Link style modal, Plan, Search, Grow, Understand). Click a step, or focus it and press Enter, to jump. Honors reduced motion.
- `landing-mobile.html`: 390 wide. Same story: the numbered subhead at phone size, the four account groups in a 2 by 2 grid converging on the FinSight card, and an accent tab strip instead of the pinned tour. The header has the Menu button (left of the logo): tap it to open the sheet with What it does, Security, Questions, and Sign in. Closes on X, tap outside, Escape, or a link tap.
- `subheads.html`: seven numbered subhead variations (a to g) under the locked headline, at 1280, with 390 renderings of the recommended one (c), the fallback (a), and the left-aligned hero (g). Shows the two ways to resolve left-aligned lines under a centered headline: center the block and left align inside it, or left align the whole hero. Ends with the ranked top 3 and the recommendation.

## overview-redesign/ (spec: `docs/specs/overview-redesign.md`)
- `overview.html`: desktop 1280. Top bar with the account menu (click the round icon: opens, closes on Escape or outside click, arrow keys work), sub-header row with tabs and the Update data button (click it to see the busy then cooling down states), the check-in line above the KPI tiles (click Details to expand), KPI strip, Net worth, Budgets next to Spending by month with category drill-in, Insights.
- `overview-mobile.html`: 390 wide, single column. Interactive header: tap Menu (left of the logo) to open the view sheet, tap the account icon for the account menu, tap Update data for the busy and cooldown states. There is no bottom tab bar and no tab strip on mobile.
- `mobile-nav.html`: reference sheet for mobile navigation: dashboard menu closed, open with Overview current, open with Budgets current, the landing menu open, and the interaction rules table (placement, closing, focus trap, ARIA).
- `overview-checkin-states.html`: the check-in line in every state: collapsed, expanded, first visit ("Today"), loading, failure, mobile, plus the sentence rules.
- `overview-over-budget.html`: the over-budget alert as a second row inside the check-in card. A full Overview with one budget over, then a state gallery: one over; several over, collapsed and expanded (the Show button works); pace warning only (no row); first visit; sentence loading; sentence failed; budgets failed (no row); two phone-width states (390); the not-dismissible rules; and the status palette note panel.
- `overview-empty.html`: new user with no linked account; Update data disabled; check-in line hidden (annotated).
- `overview-loading.html`: loading skeleton including the check-in line.
- `chrome-states.html`: reference sheet for the dashboard chrome. Update data idle, busy, cooling down (desktop and mobile); account menu closed (rest, hover, focus) and open on desktop and mobile; an annotated "future slots" menu that is not part of the real build; interaction rules.

## How to verify visually
Open the files above directly in a browser; no server is needed.
- Landing at 1280: `landing.html`, scroll from the top and check the numbered subhead, the four-group flow visual and its caption, and the product shot. At 390: `landing-mobile.html` (open the Menu sheet, check the 2 by 2 account grid). Subhead options at 1280 and 390: `subheads.html`.
- Overview at 1280: `overview.html` plus the state files above, in particular `overview-over-budget.html` for the alert row. At 390: `overview-mobile.html` with the menu closed and open, `mobile-nav.html`, and the phone frames in `overview-over-budget.html`.
- In the built app, agents run the real frontend under Playwright with mocked `/api` responses and attach screenshots to the PR; each spec lists the states to capture under "How to verify visually".

The legacy `landing-overview-redesign/` mockups, if present in an older checkout, are superseded.
