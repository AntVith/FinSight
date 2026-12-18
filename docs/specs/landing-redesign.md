# Spec: Landing page redesign

- Slug: landing-redesign
- Status: draft (revision 4: lagoon locked, subhead variants, mobile menu)
- Mockups (open in a browser): `docs/specs/mockups/landing-redesign/landing.html` (1280), `landing-mobile.html` (390, with the working Menu button), `subheads.html` (eight subhead variants under the locked headline), and `docs/specs/mockups/overview-redesign/mobile-nav.html` (the landing menu open, next to the dashboard menu). Index: `docs/specs/mockups/README.md`.
- Supersedes the landing half of `docs/specs/landing-overview-redesign.md`. The Overview half is `docs/specs/overview-redesign.md`, which also holds the status palette and the shared dashboard chrome (account menu, Update data button, check-in line, mobile menu).

## Decisions (made by the human)
- Headline locked: "Personal finance, simplified."
- Accent color locked: Lagoon teal (token set below). Mint, the earlier blue, and the other candidates are dropped.
- The check-in line above the KPI tiles and its states are approved as they are (Overview spec).
- No bottom tab bar on mobile. Navigation is a hamburger menu (this spec for the landing, the Overview spec for the dashboard).
- Copy honesty rules (from the project owner): sync is manual and limited to once an hour, and only accounts linked through Plaid are included. "One-click update" is fine; never "automatic", "real time", or "all your accounts"; say "your linked accounts".

## Problem
The current landing page leads with "Ditch the spreadsheets" and a technical sentence about Plaid and Claude, so a first-time visitor cannot tell in one glance that FinSight is a place to understand and plan personal finance. It spends a third of its length on a tech-stack section aimed at engineers and never shows the product doing anything. It also never says the thing that makes the product worth using: you no longer have to open each account in a different place. On a phone, the header shows only the logo and one button, so What it does, Security, Questions, and Sign in are unreachable.

## Goal
In five seconds a visitor knows what FinSight is (a home base for personal finance: spending, budgets, and net worth) and why it is easier (update here instead of checking each account). By the end of the scroll they have seen how accounts connect, how budgets work, how transactions are searched, net worth, and insights.

## Audience
Primary: people who want a simple way to understand their money. Secondary: reviewers and engineers, served by footer links only (View source, Talk to the engineer), not by a tech-stack section.

## Design principles
1. One idea per screen. Each section has one headline and at most one sentence.
2. Type does the talking: 88px hero and 64px section headlines on desktop (44px and 36px on mobile), tight tracking, system font stack, weight 700 for headlines.
3. The product is the imagery. Every visual is built from real UI patterns (account rows, cards, budget bars, transaction rows, net worth line) with demo numbers. No stock art, no gradient blobs, no illustrations.
4. Restraint: white and light gray surfaces, near-black ink, one accent color, one black closing section.
5. Whitespace: 160px of vertical padding between sections on desktop, 88px on mobile.
6. Motion with purpose: content fades up once as it enters (Intersection Observer); the product tour is scroll-driven; the account wires in the hero visual animate gently. Everything respects `prefers-reduced-motion`. No animation library.
7. Real, not staged: no sandbox badge, no "not real" section. Describe only what exists today (see the copy honesty rules above).

## Accent color: Lagoon teal (locked)
Eight tokens; the same set is used by the Overview spec. Components reference Tailwind `brand-*` utilities, never raw hex.
| Token | Hex | Used for |
| --- | --- | --- |
| `accent` | `#0B7285` | Primary buttons, nav "Get started", logo tile, active tour tab pill on mobile, active view in the mobile menu, "Update data" chip in the hero visual |
| `on-accent` | `#FFFFFF` | Text on any `accent` fill |
| `accent-strong` | `#0B7285` | Net worth line, budget progress fill, tour progress bar, account wires, focus ring |
| `accent-soft` | `#E1F4F8` | Read-only note in the Connect panel, check-in label pill |
| `accent-tint` | `#A9DCE6` | Past-month bars (decorative; values are printed) |
| `accent-ink` | `#0B7285` | Eyebrows, text links on white, small arrows |
| `accent-dark` | `#5CD0E6` | Primary button fill and text link on the black closing section and in dark mode |
| `on-accent-dark` | `#0B0E1A` | Text on `accent-dark` |

### Contrast, computed
WCAG 2.x ratios from the hex values (relative luminance with the sRGB transfer function), rounded to one decimal. This session had no shell, so the figures were worked by hand; the implementation's axe check is the authority. Page gray is `#F5F5F7`, dark page is `#0B0E1A`.
| Pairing | Ratio | Target | Result |
| --- | --- | --- | --- |
| `on-accent` on `accent` | 5.6 | 4.5 | Pass |
| `accent-ink` on white | 5.6 | 4.5 | Pass |
| `accent-ink` on gray `#F5F5F7` | 5.1 | 4.5 | Pass |
| `accent-ink` on `accent-soft` | 4.9 | 4.5 | Pass |
| `accent-strong` (lines, bars, focus ring) on white | 5.6 | 3.0 | Pass |
| `accent-strong` on gray | 5.1 | 3.0 | Pass |
| `accent-dark` on dark page `#0B0E1A` | 10.6 | 4.5 | Pass |
| `on-accent-dark` on `accent-dark` | 10.6 | 4.5 | Pass |
| `accent-tint` on white | 1.5 | decorative | Not relied on; every bar carries a printed value and a tooltip |

No pairing is below AA and no token was changed.

### Lagoon next to the status colors
Budget status uses the shared palette: On track is a neutral chip, "On pace to go over" is amber (text `#92400E` on `#FEF3C7`, bar `#D97706`), "Over by $N" is red (text `#B91C1C` on `#FEE2E2`, bar `#DC2626`); positive deltas are ink text with a small `accent-ink` arrow.
- Hue: lagoon is about 190 degrees; amber is about 32 and red about 0, so the gap is more than 150 degrees in both cases. Teal bars and amber or red bars read as clearly different colors.
- Neutral chip: the On track chip is achromatic gray (`#3A3A3C` on `#F0F0F3`), the lagoon pill ("Since Dec 11") is tinted (`#0B7285` on `#E1F4F8`). Both are pale pills, but the tint and text color differ, and the labels differ.
- Lightness: bar luminance is teal 0.14, red 0.17, amber 0.28. Teal against amber differs by about 1.8 to 1. Teal against red is close (about 1.15 to 1), so for color-blind users the two differ mostly by hue. Status therefore never relies on bar color: every row has a text chip, over rows are full width with a soft red row tint and the amount ("$112 / $100"), and warning rows show the projection.
- Lagoon is darker and bluer than the rejected mint, so the old mint feel is gone; confirm on screen in the Playwright screenshots.

Single place to change in code: the Tailwind brand tokens in `frontend/src/index.css` (`@theme`, `--color-brand-*`).

## Hero copy
- Headline (locked): "Personal finance, simplified."
- Subhead: eight variants are rendered under the locked headline in `subheads.html`. Variant 1 is the human's option 3 verbatim; variants 2 to 8 are takes on the three-beat idea. The mockups are set to the recommendation, variant 7.

### Subhead variants
| # | Layout | Copy |
| --- | --- | --- |
| 1 | Two sentences (option 3) | Stop checking every account. Update your data here and get the whole picture. |
| 2 | One sentence | One home base for budgets, spending, and net worth, a one-click update from your linked accounts, and one clear picture. |
| 3 | Three short lines, stacked | One home base for budgets, spending, and net worth. / One-click update from your linked accounts. / One clear picture. |
| 4 | Inline row of three labeled items with icons | One home base: Budgets, spending, and net worth. / One-click update: Fetches data from your linked accounts. / One clear picture: See where you stand. |
| 5 | Short lead plus a three-column strip under the buttons | Your home base for budgets, spending, and net worth. Strip: One home base, One-click update, One clear picture. |
| 6 | Chips plus two beats | Chips: Budgets, Spending, Net worth. One home base. One-click update from your linked accounts. One clear picture. |
| 7 | Big three-beat lead plus one support line | One home base. One-click update. One clear picture. / Budgets, spending, and net worth, brought together from your linked accounts. |
| 8 | Hybrid | Stop checking every account. One click updates your linked accounts, and you get one clear picture. |

Ranked top 3:
1. **Variant 7.** Carries all three beats the human asked for in a single glance, then names what is inside and keeps the honest "your linked accounts". Two blocks only, so the buttons stay high and the accounts-to-one-view visual below does not compete. The lead is three parallel noun phrases, which is the calm, repeatable rhythm that makes a hero feel like an Apple page. Weakness: "One-click update" alone is terse; the support line and the hero visual explain it.
2. **Variant 1 (option 3 verbatim, the human's lean).** The shortest and most direct statement of the benefit. Weakness: loses "home base" and the three named things, and "Stop" can read as scolding. It remains the strongest fallback; swapping it in is one paragraph in each landing mockup.
3. **Variant 3.** The strongest typography, easy to scan. Weakness: three stacked lines push the buttons about 110px lower in a hero that already has a large visual.

Recommendation: variant 7 in the hero. Candidate use for variant 1: its first sentence ("Stop checking every account.") would also work as the Statement section line if the human prefers it there. Variants 4 and 5 are not recommended because the hero visual already shows the same three ideas as a diagram; 2, 6, and 8 are weaker rewrites of 7 and 1.

## The "one update, whole picture" message elsewhere
- **Hero visual** (below the buttons, above the product shot): a checking account ($8,240), a credit card ($1,320 owed), and a savings account ($4,240) listed on the left; three dashed wires, gently animated, converge on one FinSight card on the right showing net worth ($48,210), "Updated 9:41 AM", and an "Update data" pill. Caption: "Three linked accounts, one view of where you stand." (changed from "Three accounts. One update. One view." so the hero does not repeat the three-beat lead.) The numbers match the product shot below. On mobile the three accounts sit in a row, the wires converge downward, and the FinSight card is below. Static fallback under reduced motion. The wires are decorative (`aria-hidden`); the group has an `aria-label` describing the flow.
- **Statement section**: "Money is simpler when it is all in one place." with the sub "Connect your accounts once. Update here, see where you stand, and plan the month."
- **First tour step (Connect)**: "Link your accounts once through Plaid. After that, one update here replaces checking each one. Read-only, so FinSight can see activity but never move money."
- **Closing section**: "Start with a clear picture." with the sub "Link your accounts once. One update here, and you know where you stand."

## Navigation
Desktop (768px and wider): sticky translucent header with logo, "What it does", "Security", "Questions", "Sign in", and the accent pill "Get started". Signed-out only; no email or account menu.

Mobile (below 768px): the link row is replaced by a Menu button (three-bar icon, 44px target) to the left of the logo; "Get started" stays on the right because it is the primary action.
- Yes, the landing gets the same hamburger as the dashboard, in the same position, so the two surfaces behave alike.
- Open state: a sheet drops from the header over a dimmed page, listing What it does, Security, Questions, a divider, then Sign in. Rows are 52px with 19px semibold type. The three section items are in-page anchors that close the sheet and scroll; Sign in goes to the existing sign-in route.
- Close: the Menu button (now an X), a tap on the dimmed page, Escape, choosing an item, or resizing to 768px or wider. Focus returns to the Menu button on X, scrim, and Escape. Focus is trapped while open. The page behind does not scroll.
- ARIA: button `aria-label="Menu"`, `aria-expanded`, `aria-controls`; the sheet is a `nav` with `aria-label="Site"` containing links (a disclosure, not `role="menu"`).
- Reduced motion: no slide or fade.
- Mockups: `landing-mobile.html` (working) and the open state in `docs/specs/mockups/overview-redesign/mobile-nav.html`.

## Section structure and copy
Copy is final unless the human edits it. No em-dashes anywhere.
1. **Nav**: as above.
2. **Hero**: locked headline, chosen subhead, buttons "Try the demo" (primary, only when demo credentials are configured on the build, else primary becomes "Create an account") and text link "Create an account". Then the accounts-to-one-view visual, then a large framed product shot of the real Overview (KPI strip, net worth line, budgets) about 1120px wide.
3. **Statement**: as above.
4. **Product tour** (scroll-pinned, 5 steps). Left: step list with one active step expanded; right: framed product panel that swaps. Progress bar under the list. Clicking a step scrolls to it. On mobile: a horizontally scrolling tab strip (active tab is an accent pill) and one panel at a time.
   - Connect: text above. Panel: Plaid Link style modal ("Choose your bank", three generic institutions, a read-only note, "Secured by Plaid"). An illustration, not the real Plaid UI; no Plaid logo asset unless Plaid's brand guidelines are confirmed.
   - Plan: "Set a monthly limit for any category and see how you are pacing." Panel: budget lines with status chips.
   - Search: "Every transaction in one list. Filter by category, date, or merchant." Engineering must confirm which filters exist; until then ship "Every transaction in one list, searchable."
   - Grow: "Watch your net worth over time, estimated from your accounts." Panel: net worth line.
   - Understand: "Plain-language summaries of what changed, so nothing surprises you." Panel: three insight cards plus "Summaries describe your data. They are not financial advice."
5. **Security**: eyebrow "Security", headline "Connected, never in control." Sub "Accounts link through Plaid. FinSight gets read-only access and never sees your bank password." Three columns: Read-only; Encrypted tokens; Plain summaries.
6. **Questions** (three, no accordion): Can I try it first?; Is this financial advice?; Which banks work? ("Banks supported by Plaid. Today FinSight runs against Plaid's test banks.").
7. **Closing**: black section, headline and sub above, same two actions; the primary uses `accent-dark` with `on-accent-dark` text, the link uses `accent-dark`.
8. **Footer**: copyright, "View source", "Talk to the engineer", and one quiet line: "Currently connected to Plaid's test banks. No real accounts are used."

Removed: sandbox badge, "Real vs not real" section, tech-stack pills, "Built like a product" cards, dashed product placeholder, amber "Demo login is not configured" banner.

## Scope
- Rework `Landing.tsx`, `LandingPreview`, `LandingNarrativeStack`, `data/landingMock`, and their tests.
- New small components under `src/components/` (for example `LandingTour`, `LandingAccountsFlow`, `RevealOnScroll`, and a shared `MobileNavSheet` used by the landing and the dashboard), one folder each; Intersection Observer in a hook under `src/hooks/`. The flow visual is plain markup plus an SVG, with CSS animation.
- Product panels reuse real component visuals with synthetic data; no API calls on the landing page.
- Marketing nav in `Navbar.tsx`: accent "Get started" button and the mobile Menu button. The rest of the Navbar work (account menu, dashboard menu) is in the Overview spec.
- Dark mode: new sections keep `dark:` variants; the closing section is already dark. Mockups show light only.

## Non-goals
- No new dependencies, fonts, icon libraries, or animation libraries (CSS transitions and keyframes, `position: sticky`, Intersection Observer only).
- No changes to auth, Plaid Link hook, token handling, or deploy config.
- No claims of real money movement, guaranteed bank coverage, pricing, regulated advice, automatic syncing, or real-time data.
- No Apple branding, assets, or fonts.

## Data needs
None from the backend. Demo availability uses existing `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` (public, sandbox only).

## Acceptance criteria
1. Given a signed-out visitor at 1280 and 390 wide, when `/` loads, then the first viewport shows the headline, subhead, and a primary button, with no horizontal scroll.
2. Given the landing DOM text, when scanned in a test, then it has no em-dash, no "sandbox demo" badge, no "not real" heading, no "automatic" or "automatically", no "real time" or "real-time", no "all your accounts", and no unverifiable numeric claim.
3. Given the page, then sections appear in this order: hero (headline, subhead, buttons, accounts-to-one-view visual, product shot), statement, tour, security, questions, closing, footer; there are no tech-stack pills.
4. Given the tour at 1280, when the visitor scrolls through it, then exactly one of the 5 steps and one panel is active at a time, in order, the progress bar advances, and clicking a step makes it active.
5. Given 390 wide, when a tab is tapped, then its panel and caption replace the previous ones; the tab strip scrolls horizontally without page overflow.
6. Given `prefers-reduced-motion: reduce`, then reveal, panel, wire, and menu animations do not play and all content is visible.
7. Given `demoCredentialsConfiguredOnBuild` is false, then the primary button is "Create an account" and no warning banner shows; when true, "Try the demo" signs in as today.
8. Given keyboard only, then every step, tab, button, and menu item is reachable and shows a visible focus ring; tour panels have accessible names; the flow visual has an `aria-label` and its wires are `aria-hidden`.
9. Given a Lighthouse or axe check on `/`, then there are no critical accessibility violations and text contrast meets WCAG AA.
10. Given the repo, when `cd frontend && npx tsc -b && npm run lint && npm run build` run, then all pass and `git diff` shows no changes to `package.json` or `package-lock.json`, no `fetch`, `axios.create`, `any`, or `localStorage`.
11. Given the final screenshot set (below), then the human can compare each against the mockups before approving the PR.
12. Given the locked headline, then the hero `h1` reads exactly "Personal finance, simplified." and the subhead matches the variant the human picks (recommended: variant 7); the page `<title>` and Open Graph title use the same headline.
13. Given the landing buttons and pills, then every `accent` fill uses `on-accent` text, and every accent-colored text or link on a white or light gray surface uses `accent-ink`; the ratios in the contrast table above hold.
14. Given the Plan panel and the hero product shot, then On track is a neutral chip, warnings are amber, over is red, positive deltas use no green, and every status has a text label.
15. Given the landing source, then it contains no raw hex for the accent; colors come from the Tailwind `brand-*` tokens in `src/index.css`.
16. Given the signed-out nav, then it shows no email and no account menu.
17. Given the hero at 1280, then the accounts-to-one-view visual shows three account rows (checking, credit card, savings) with demo balances, three wires, and one FinSight card, with the caption "Three linked accounts, one view of where you stand."; at 390 the rows sit side by side above the card and nothing overflows.
18. Given the first tour step and the closing section, then each contains the "one update" idea in the wording above, and neither uses "automatic".
19. Given 390 wide and signed out, then the header shows a Menu button (accessible name "Menu", at least 44 by 44px) to the left of the logo, and "Get started" on the right; the text link row is not rendered.
20. Given the Menu button is activated by tap, Enter, or Space, then a sheet opens listing What it does, Security, Questions, and Sign in; `aria-expanded` is `true`; focus moves to the first link; the page behind is dimmed and does not scroll.
21. Given the sheet is open, when the X, the dimmed page, or Escape is used, then it closes and focus returns to the Menu button; when a link is chosen, then it closes and the page scrolls to the section or goes to sign in; Tab and Shift+Tab stay inside the Menu button and the links.
22. Given a viewport of 768px or wider, then the Menu button is not rendered and the desktop link row is shown; resizing up while the sheet is open closes it.
23. Given the hero at 1280 and 390, then the subhead is the three-beat lead plus support line (or the variant the human picked) and wraps to no more than 4 lines at 390.

## How to verify visually
Agents run the real frontend (`npm run dev`) under Playwright with `/api` mocked using sandbox fixtures, and attach screenshots to the PR. Do not design the harness here; capture:
- Routes and states: `/` signed out with demo configured, and with demo not configured; light and dark mode.
- Viewports: 1280x800, 1024x768, 390x844.
- Scroll positions: top (hero with the flow visual); statement; each of the 5 tour steps (screenshot after the panel transition ends); security; closing; footer.
- Reduced motion on, once at 1280 (wires static).
- Interaction: click a tour step; at 390 tap each tab; at 390 the Menu button closed, then open, then close with Escape (confirm focus on the button), tap a link (confirm scroll); resize from 390 to 1280 with the sheet open.
- Checks: no horizontal overflow, no console errors, no unmocked network request.

## Risks
- Human gates: none required if built as scoped. No migration, no dependency, no new env var, no auth change. A real Plaid brand asset or demo video would be a new asset decision.
- Honesty: the Connect panel and the hero visual are illustrations with sample accounts; keep "Secured by Plaid" accurate and imply no specific bank. "The whole picture" covers only linked accounts, so the Connect step and Security section must stay as written. Subheads avoid "automatic" and "real time" because syncing is manual and limited to once per hour. Variant 1's "every account" describes the user's habit of checking each one; if the human wants zero ambiguity, use variant 8's wording ("your linked accounts").
- Color: lagoon teal and red bars are close in lightness (about 1.15 to 1); status always carries a text label, so color is never the only signal.
- Sticky pinned tours can feel hijacked on slow devices; mitigated by native scrolling, click-to-jump, and a reduced-motion fallback.
- Reviewer: the README still says "Personal finance, decoded by AI"; align in a separate docs change.
- Sandbox wording: the human asked to drop sandbox framing. One quiet footer line and the "Which banks work?" answer stay because the app genuinely runs on Plaid's test banks today. Reconsider before inviting real users.

## Open questions for the human
1. Subhead: confirm variant 7 (recommended) or keep option 3 (variant 1, your lean). Either is one paragraph in the mockups.
2. Primary CTA: lead with "Try the demo" (recommended, no signup friction) or "Create an account"?
3. Product tour scroll-pinned on desktop with tabs on mobile (recommended) or simple tabs everywhere?
4. Hero flow visual: keep it with sample account names and balances (recommended; it is the clearest way to show "one update, whole picture") or replace it with a plain line of text?

Decided by product (cosmetic, change on request): the shorter Search line until engineering confirms filters; the quiet test-bank footer line stays; the flow caption changed to avoid repeating the lead; the landing mobile menu mirrors the dashboard menu.

## Recommended extras
Each can be accepted or dropped on its own.
- **Auth pages match the landing** (Login, Register): same type scale, centered single card, accent demo button. Rationale: the first click after the landing should not feel like a different product.
- **Public `/about` page** for the engineering story (stack, source). Rationale: removes the tech-stack section from the landing without losing it for reviewers.
- **Open Graph preview image and page title** from the hero. Rationale: shared links look professional. Needs a static image asset only.
- **"What changed" email or notification** after an update (roadmap, not built, not advertised). Rationale: extends the home-base idea to people who do not open the site daily.
