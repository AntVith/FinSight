# Spec: Landing page redesign

- Slug: landing-redesign
- Status: draft (revision 5: numbered subhead variations, all four account types in the hero visual)
- Mockups (open in a browser): `docs/specs/mockups/landing-redesign/landing.html` (1280), `landing-mobile.html` (390, with the working Menu button), `subheads.html` (seven numbered subhead variations, a to g, desktop plus 390 for the top ones), and `docs/specs/mockups/overview-redesign/mobile-nav.html` (the landing menu open, next to the dashboard menu). Index: `docs/specs/mockups/README.md`.
- Supersedes the landing half of `docs/specs/landing-overview-redesign.md`. The Overview half is `docs/specs/overview-redesign.md`, which also holds the status palette and the shared dashboard chrome (account menu, Update data button, check-in line, over-budget alert, mobile menu).

## Decisions (made by the human)
- Headline locked: "Personal finance, simplified."
- Accent color locked: Lagoon teal (token set below). Mint, the earlier blue, and the other candidates are dropped.
- The check-in line above the KPI tiles and its states are approved as they are (Overview spec).
- No bottom tab bar on mobile. Navigation is a hamburger menu (this spec for the landing, the Overview spec for the dashboard).
- Copy honesty rules (from the project owner): sync is manual and limited to once an hour, and only accounts linked through Plaid are included. "1 click update" is fine; never "automatic", "real time", or "all your accounts"; say "your linked accounts".
- The subhead is the three beats "1 home base.", "1 click update.", "1 clear picture.", stacked on three lines and left aligned so the numerals line up (the human's direction, revision 5). Which of the layouts in `subheads.html` ships is the human's pick; the mockups are set to the recommendation.
- Everything else in the previous revision was approved ("everything else looks good"): tour, security, questions, closing, mobile menu, account menu, Update data in the tab row.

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
| `accent-ink` | `#0B7285` | Eyebrows, text links on white, small arrows, the hero numeral "1" |
| `accent-dark` | `#5CD0E6` | Primary button fill and text link on the black closing section and in dark mode |
| `on-accent-dark` | `#0B0E1A` | Text on `accent-dark` |

### Contrast, computed
WCAG 2.x ratios from the hex values (relative luminance with the sRGB transfer function), rounded to one decimal. This session had no shell, so the figures were worked by hand; the implementation's axe check is the authority. Page gray is `#F5F5F7`, dark page is `#0B0E1A`.
| Pairing | Ratio | Target | Result |
| --- | --- | --- | --- |
| `on-accent` on `accent` | 5.6 | 4.5 | Pass |
| `accent-ink` on white (includes the hero numeral "1") | 5.6 | 4.5 | Pass |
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
- Subhead: the three beats "1 home base." / "1 click update." / "1 clear picture." on three stacked lines, left aligned so the numerals share an edge, plus one support line: "Budgets, spending, and net worth, brought together from your linked accounts."
- Seven layout variations are rendered under the locked headline in `subheads.html`, each at 1280 and the top ones at 390. The earlier eight-variant table is gone; those variants were decided.

### The layout problem
Left-aligned lines under a centered headline can look off, because the eye expects one axis. Two ways to resolve it, both mocked:
1. **Center the block, left align inside it (recommended).** The three-line block is shrink-wrapped (`width: fit-content; margin-inline: auto`), so the numerals line up in a column while the headline, support line, and buttons keep the page axis. Everything else on the page stays centered.
2. **Left align the whole hero.** One clean edge, and a natural spot for a side-by-side product shot, but it makes the hero the only left-aligned section on a centered page and forces the accounts-to-one-view visual into a two-column layout.

### Numbered subhead variations
| Letter | Treatment | Layout resolution |
| --- | --- | --- |
| a | Three lines, each with its own small lagoon numeral in a hanging column | Block centered as a unit |
| b | One giant shared "1" in ink to the left of the three-line stack | Block centered as a unit |
| c | One giant shared "1" in lagoon, thin vertical divider, three-line stack | Block centered as a unit |
| d | Numerals in lagoon outlined circles | Block centered as a unit |
| e | Plain typographic lines with muted numerals | Block centered as a unit |
| f | Per-line numerals (as a) | Whole hero left aligned |
| g | Giant lagoon "1" with divider (as c) | Whole hero left aligned |

Ranked top 3:
1. **c: giant shared lagoon "1" with a hairline divider, block centered as a unit (recommended).** One numeral says "one" once, so the three lines can be short ("home base.", "click update.", "clear picture.") and the hero gets a single distinctive focal object, in the Apple style of a big numeral next to short lines. Lagoon (5.6 to 1 on white) keeps the headline the loudest element. The copy stays honest. Weakness: it needs exactly three parallel beats; if a line is later edited so it no longer completes "1 ...", the idea breaks.
2. **a: per-line numerals in a hanging column, block centered as a unit (fallback).** The literal reading of the human's first request and the clearest to scan. Weakness: three repeated numerals read more like a list than a statement, and the block is narrower than the headline.
3. **g: whole hero left aligned with the giant numeral.** The strongest poster-like hero and the best base for a two-column hero. Third because it restructures the page for a gain that c achieves without that cost.

Not recommended: b (a black numeral competes with the headline), d (circles look like ordered steps and echo the product tour), e (the muted numerals fail contrast if made legible and lose the point), f (same page-structure cost as g, with the less distinctive treatment).

Recommendation: **c**. `landing.html` and `landing-mobile.html` use it. Variation a is a one-block swap if the shared numeral reads as a step number in review.

### Accessibility and implementation notes for the subhead
- Render the stack as a block with a visually hidden text "1 home base. 1 click update. 1 clear picture." and mark the visual numeral and the three visual lines `aria-hidden`. Screen readers then hear the three beats once, with the numeral.
- Numerals use tabular figures. At 390 the numeral is 96px and the lines 24px; the block is about 230px wide and the support line wraps to at most 3 lines.
- Honesty: "1 click update" describes one manual action; the support line carries "your linked accounts"; the hero visual caption and fine print carry the net worth definition.
- Support line alternative if a shorter one is wanted: "Budgets, spending, and net worth from your linked accounts, in one place." The current line is kept because it reads warmer.

## The "one update, whole picture" message elsewhere
- **Hero visual** (below the buttons, above the product shot): the four account types the app supports, shown as four labeled groups on the left (Cash, Investments, Credit, Loans, seven sample accounts in total) with one dashed wire per group converging on one FinSight card on the right. The card shows net worth ($48,210, +$3,140), a split of "What you own $70,430" and "What you owe $22,220", "Updated 9:41 AM", and an "Update data" pill. Detail in "Hero visual: account types and net worth" below.
- **Statement section**: "Money is simpler when it is all in one place." with the sub "Connect your accounts once. Update here, see where you stand, and plan the month."
- **First tour step (Connect)**: "Link your accounts once through Plaid. After that, one update here replaces checking each one. Read-only, so FinSight can see activity but never move money."
- **Closing section**: "Start with a clear picture." with the sub "Link your accounts once. One update here, and you know where you stand."

## Hero visual: account types and net worth
The previous visual showed only checking, a credit card, and savings. The app's data model and UI support four account types, so the visual now shows all four.

What the code says (verified in `frontend/src/components/AccountCard/AccountCard.tsx`, `frontend/src/views/DashboardAccounts.tsx`, `backend/openapi.yaml`): account `type` is one of `depository`, `credit`, `investment`, `loan`, `other`. The accounts page labels depository by subtype (Checking, Savings), credit as Credit card, and shows generic "Investment" and "Loan" badges for the other two. The existing Cash KPI counts depository only and Credit owed counts credit only.

Groups shown (sample accounts; names are illustrative, the app does not claim to support specific subtypes):
| Group | Plaid type | Sample accounts | Demo total |
| --- | --- | --- | --- |
| Cash | depository | Checking $8,240, Savings $4,240 | $12,480 |
| Investments | investment | Brokerage $24,750, 401(k) $33,200 | $57,950 |
| Credit | credit | Credit card $1,320 | $1,320 |
| Loans | loan | Student loan $14,600, Auto loan $6,300 | $20,900 |

Net worth, as the Overview spec defines it: assets minus liabilities, using each account's `balance_current` as of the last update, with depository and investment counted as assets and credit and loan as liabilities (type `other` is not counted). Demo math: $12,480 + $57,950 = $70,430 owned; $1,320 + $20,900 = $22,220 owed; $70,430 - $22,220 = $48,210. Cash ($12,480) and Credit owed ($1,320) match the KPI strip in the product shot below it.

What net worth does not include (the caveat shown on the page): the history line is an estimate walked back from transactions, so it leaves out investment price changes and loan interest. The current value is only as fresh as the last Update data. Both are stated in a small line under the caption. Honest framing used in the mockups:
- Caption: "Cash, investments, credit, and loans from your linked accounts, in one net worth."
- Fine print: "Net worth is what you own minus what you owe, from your latest balances. The history line is an estimate from transactions and leaves out investment price changes and loan interest."

Layout:
- Desktop (1280): left column of four group cards (label, group total, one line per account), four dashed wires converging on the FinSight card on the right. The total height is about 400px. No individual icons per account row; one icon per group keeps it quiet.
- Mobile (390): a calm 2 by 2 grid of the same four group cards, two dashed wires converging into the FinSight card below. The accounts are not individually wired.
- Static under reduced motion. The group list is read as one image with an `aria-label`; wires are `aria-hidden`.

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
2. **Hero**: locked headline, the numbered subhead and its support line, buttons "Try the demo" (primary, only when demo credentials are configured on the build, else primary becomes "Create an account") and text link "Create an account". Then the accounts-to-one-view visual with its caption and fine print, then a large framed product shot of the real Overview (KPI strip, net worth line, budgets) about 1120px wide.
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
- New small components under `src/components/` (for example `LandingTour`, `LandingAccountsFlow`, `RevealOnScroll`, and a shared `MobileNavSheet` used by the landing and the dashboard), one folder each; Intersection Observer in a hook under `src/hooks/`. The flow visual is plain markup plus an SVG, with CSS animation. The numbered subhead is plain markup and Tailwind utilities.
- Product panels reuse real component visuals with synthetic data; no API calls on the landing page.
- Marketing nav in `Navbar.tsx`: accent "Get started" button and the mobile Menu button. The rest of the Navbar work (account menu, dashboard menu) is in the Overview spec.
- Dark mode: new sections keep `dark:` variants; the closing section is already dark. Mockups show light only.

## Non-goals
- No new dependencies, fonts, icon libraries, or animation libraries (CSS transitions and keyframes, `position: sticky`, Intersection Observer only).
- No changes to auth, Plaid Link hook, token handling, or deploy config.
- No claims of real money movement, guaranteed bank coverage, pricing, regulated advice, automatic syncing, or real-time data.
- No change to which Plaid products Link requests. See the risk below.
- No Apple branding, assets, or fonts.

## Data needs
None from the backend. Demo availability uses existing `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` (public, sandbox only). The hero visual uses fixed demo numbers.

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
12. Given the locked headline, then the hero `h1` reads exactly "Personal finance, simplified."; the page `<title>` and Open Graph title use the same headline.
13. Given the landing buttons and pills, then every `accent` fill uses `on-accent` text, and every accent-colored text or link on a white or light gray surface uses `accent-ink`; the ratios in the contrast table above hold.
14. Given the Plan panel and the hero product shot, then On track is a neutral chip, warnings are amber, over is red, positive deltas use no green, and every status has a text label.
15. Given the landing source, then it contains no raw hex for the accent; colors come from the Tailwind `brand-*` tokens in `src/index.css`.
16. Given the signed-out nav, then it shows no email and no account menu.
17. Given the hero at 1280, then the accounts-to-one-view visual shows four labeled groups (Cash, Investments, Credit, Loans) with seven sample accounts and their demo balances, one wire per group, and one FinSight card showing net worth, "What you own", "What you owe", "Updated" time, and an "Update data" pill; at 390 the four groups sit in a 2 by 2 grid above the card and nothing overflows.
18. Given the first tour step and the closing section, then each contains the "one update" idea in the wording above, and neither uses "automatic".
19. Given 390 wide and signed out, then the header shows a Menu button (accessible name "Menu", at least 44 by 44px) to the left of the logo, and "Get started" on the right; the text link row is not rendered.
20. Given the Menu button is activated by tap, Enter, or Space, then a sheet opens listing What it does, Security, Questions, and Sign in; `aria-expanded` is `true`; focus moves to the first link; the page behind is dimmed and does not scroll.
21. Given the sheet is open, when the X, the dimmed page, or Escape is used, then it closes and focus returns to the Menu button; when a link is chosen, then it closes and the page scrolls to the section or goes to sign in; Tab and Shift+Tab stay inside the Menu button and the links.
22. Given a viewport of 768px or wider, then the Menu button is not rendered and the desktop link row is shown; resizing up while the sheet is open closes it.
23. Given the hero at 1280 and 390, then the subhead is the numbered three-beat stack plus the support line, wraps to no more than 4 lines at 390 for the support line plus the stack, and the stack is the variation the human picked (recommended: c).
24. Given the numbered stack, then the three lines are left aligned inside a block that is centered as a unit (the numerals share one left edge in variation a, and the shared numeral and the three lines share one top and bottom in variation c), and the headline, support line, and buttons remain centered.
25. Given a screen reader, then the numbered stack is announced once as "1 home base. 1 click update. 1 clear picture." and the decorative numeral and visual lines are `aria-hidden`; the numeral's text color is `accent-ink` and meets 4.5 to 1 on white.
26. Given the hero visual's demo data, then Cash plus Investments minus Credit minus Loans equals the net worth shown ($12,480 + $57,950 - $1,320 - $20,900 = $48,210), "What you own" is $70,430, "What you owe" is $22,220, and Cash and Credit owed equal the KPI values in the product shot below.
27. Given the hero visual's caption and fine print, then they read exactly as written above, state that the history line leaves out investment price changes and loan interest, and contain no "automatic", "real time", or "all your accounts".

## How to verify visually
Agents run the real frontend (`npm run dev`) under Playwright with `/api` mocked using sandbox fixtures, and attach screenshots to the PR. Do not design the harness here; capture:
- Routes and states: `/` signed out with demo configured, and with demo not configured; light and dark mode.
- Viewports: 1280x800, 1024x768, 390x844.
- Scroll positions: top (hero with the numbered subhead and the four-group flow visual); statement; each of the 5 tour steps (screenshot after the panel transition ends); security; closing; footer.
- Reduced motion on, once at 1280 (wires static).
- Interaction: click a tour step; at 390 tap each tab; at 390 the Menu button closed, then open, then close with Escape (confirm focus on the button), tap a link (confirm scroll); resize from 390 to 1280 with the sheet open.
- Checks: no horizontal overflow, no console errors, no unmocked network request; the hero numeral and the three lines are vertically aligned; the four groups and the FinSight card do not overlap at 1024.

## Risks
- Human gates: none required if built as scoped. No migration, no dependency, no new env var, no auth change. A real Plaid brand asset or demo video would be a new asset decision.
- **Investments and loans (needs engineering confirmation, possible Plaid gate).** The data model, openapi enum, and Accounts page handle `investment` and `loan` accounts, but the Link token requests only the Plaid `transactions` product (`backend/internal/plaid/plaid.go`). Plaid still returns every account at a linked institution with its balance, so balances for such accounts should appear, but holdings, loan terms, and liabilities are not fetched, and an institution that offers only investments or loans may not link through the transactions product. Engineering must confirm with Plaid sandbox data that investment and loan balances do arrive and that net worth includes them before the hero caption ships as written. Requesting more Plaid products would be a change to the Plaid integration and needs the human's explicit approval; this spec does not propose it. If investments or loans do not reliably link, soften the caption to "your linked accounts" and keep the visual as an illustration.
- Honesty: the Connect panel and the hero visual are illustrations with sample accounts; keep "Secured by Plaid" accurate and imply no specific bank. "The whole picture" covers only linked accounts, so the Connect step and Security section must stay as written. The subhead avoids "automatic" and "real time" because syncing is manual and limited to once per hour. Net worth is estimated; the fine print says so.
- Color: lagoon teal and red bars are close in lightness (about 1.15 to 1); status always carries a text label, so color is never the only signal.
- Sticky pinned tours can feel hijacked on slow devices; mitigated by native scrolling, click-to-jump, and a reduced-motion fallback.
- A large shared numeral is a typographic risk at in-between widths (about 768px): verify it does not push the stack out of the container; step the numeral down at the `md` breakpoint.
- Reviewer: the README still says "Personal finance, decoded by AI"; align in a separate docs change.
- Sandbox wording: the human asked to drop sandbox framing. One quiet footer line and the "Which banks work?" answer stay because the app genuinely runs on Plaid's test banks today. Reconsider before inviting real users.

## Open questions for the human
1. Subhead layout: confirm c (recommended, giant shared lagoon "1" with a divider) or choose a (per-line numerals) or g (left aligned hero). Each is a one-block change in the mockups.
2. Primary CTA: lead with "Try the demo" (recommended, no signup friction) or "Create an account"?
3. Product tour scroll-pinned on desktop with tabs on mobile (recommended) or simple tabs everywhere?
4. Hero flow visual: the four groups with sample account names and balances (recommended), or something lighter?
5. Investments and loans: confirm that showing them in the hero visual is acceptable before engineering confirms they link in practice (see the risk above). Product recommends yes, with the caption softened if engineering finds they do not.

Decided by product (cosmetic, change on request): the shorter Search line until engineering confirms filters; the quiet test-bank footer line stays; the landing mobile menu mirrors the dashboard menu; the visual's order is Cash, Investments, Credit, Loans (what you own first, then what you owe); the sample subtype names (Brokerage, 401(k), Student loan, Auto loan) are illustrative.

## Recommended extras
Each can be accepted or dropped on its own.
- **Auth pages match the landing** (Login, Register): same type scale, centered single card, accent demo button. Rationale: the first click after the landing should not feel like a different product.
- **Public `/about` page** for the engineering story (stack, source). Rationale: removes the tech-stack section from the landing without losing it for reviewers.
- **Open Graph preview image and page title** from the hero. Rationale: shared links look professional. Needs a static image asset only.
- **"What changed" email or notification** after an update (roadmap, not built, not advertised). Rationale: extends the home-base idea to people who do not open the site daily.
