# Mockups

Static HTML, no server, no network, system fonts, inline CSS and JS. Open any file directly in a browser. Demo numbers only. These are design references, not pixel specs, and they are not shipped in the app bundle.

Accent color: the human rejected mint and the earlier blue. Ten options are compared in `colors/colors.html`; every landing and Overview mockup uses CSS custom properties for the accent, in one `:root` block per file, currently set to the top-ranked pick, Ultraviolet. Changing the chosen color later is a one-block edit. The token set (accent, on-accent, accent-strong, accent-soft, accent-tint, accent-ink, accent-dark, on-accent-dark), computed contrast ratios, and status-color collisions are in `docs/specs/overview-redesign.md`. Budget status uses neutral, amber, and red; there is no green.

Preview helper: `landing.html`, `landing-mobile.html`, and `overview.html` accept `?accent=violet`, `?accent=lagoon`, or `?accent=plum` to swap the tokens for the top 3 picks. It is a small script in each file for review only and is not part of the design.

## colors/
- `colors.html`: one card per color (ten), each a live miniature of the real UI driven by custom properties, with a swatch row, contrast ratios computed in the page, and a collision check against amber and red, plus the ranked top 3.
- `landing-violet.html`, `landing-lagoon.html`, `landing-plum.html`, `overview-violet.html`, `overview-lagoon.html`, `overview-plum.html`: the real landing and Overview mockups in each top 3 color. These are thin wrappers that open `landing-redesign/landing.html` or `overview-redesign/overview.html` with the matching `?accent=` value (a physical copy per color was not possible without a shell in the authoring session), so they need the sibling folders next to them.

## landing-redesign/ (spec: `docs/specs/landing-redesign.md`)
- `landing.html`: desktop 1280. Scroll the page: headline, subhead, and the accounts-to-one-view visual fade in (a checking account, a credit card, and savings feed one FinSight card through animated dashed wires), then the product shot, then the product tour pins to the screen and swaps panels as you scroll (Connect with a Plaid Link style modal, Plan, Search, Grow, Understand). Click a step, or focus it and press Enter, to jump. Honors reduced motion.
- `landing-mobile.html`: 390 wide. Same story with the accounts row converging downward and an accent tab strip instead of the pinned tour.
- `subheads.html`: the locked headline "Personal finance, simplified." shown once per subhead option (ten), with both buttons and a rank badge on the top 3.
- `headlines.html`: archive of the 14 headline options. Superseded because the headline is locked; it still shows the old mint accent and is not updated.

## overview-redesign/ (spec: `docs/specs/overview-redesign.md`)
- `overview.html`: desktop 1280. Top bar with the account menu (click the round icon: opens, closes on Escape or outside click, arrow keys work), sub-header row with tabs and the Update data button (click it to see the busy then cooling down states), the check-in line above the KPI tiles (click Details to expand), KPI strip, Net worth, Budgets next to Spending by month with category drill-in, Insights.
- `overview-mobile.html`: 390 wide, same chrome and check-in line, single column, bottom tab bar (see Recommended extras).
- `overview-checkin-states.html`: the check-in line in every state: collapsed, expanded, first visit ("Today"), loading, failure, mobile, plus the sentence rules.
- `overview-empty.html`: new user with no linked account; Update data disabled; check-in line hidden (annotated).
- `overview-loading.html`: loading skeleton including the check-in line.
- `overview-over-budget.html`: two categories over budget, check-in line reading "2 budgets are over", alert banner, projected overshoot, and a design note panel showing the status palette.
- `chrome-states.html`: reference sheet for the dashboard chrome. Update data idle, busy, cooling down (desktop and mobile); account menu closed (rest, hover, focus) and open on desktop and mobile; an annotated "future slots" menu that is not part of the real build; interaction rules.

The legacy `landing-overview-redesign/` mockups are superseded and left in place (they still use the old blue).
