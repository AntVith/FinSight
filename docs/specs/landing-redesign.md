# Spec: Landing page redesign

- Slug: landing-redesign
- Status: draft (revision 3: ten accent colors, locked headline with subhead options, accounts-to-one-view visual)
- Mockups (open in a browser): `docs/specs/mockups/landing-redesign/landing.html` (1280), `landing-mobile.html` (390), `subheads.html` (the locked headline with 10 subhead options), `headlines.html` (archive of the 14 headline options, superseded: the headline is locked and the file still shows the old mint). Colors: `docs/specs/mockups/colors/colors.html`. Index: `docs/specs/mockups/README.md`.
- Supersedes the landing half of `docs/specs/landing-overview-redesign.md`. The Overview half is `docs/specs/overview-redesign.md`, which also holds the full color tables, the status palette, and the shared dashboard chrome (account menu, Update data button, check-in line).

## Problem
The current landing page leads with "Ditch the spreadsheets" and a technical sentence about Plaid and Claude, so a first-time visitor cannot tell in one glance that FinSight is a place to understand and plan personal finance. It spends a third of its length on a tech-stack section aimed at engineers and never shows the product doing anything. It also never says the thing that makes the product worth using: you no longer have to open each account in a different place.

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
7. Real, not staged: no sandbox badge, no "not real" section. Describe only what exists today. Do not claim automation that is manual today: the Update data button is a manual action limited to once per hour, so copy says "update", never "automatic". Only accounts linked through Plaid are included, so copy never says "all your accounts".

## Accent color
The human rejected mint and the earlier blue, so product proposes ten different directions, each with a full token set and computed contrast. The complete tables (tokens, hex, ratios, collision with status colors) are in `docs/specs/overview-redesign.md`; the visual comparison, with one live miniature of the real UI per color, is `docs/specs/mockups/colors/colors.html`.

Names: 1 Deep indigo, 2 Ultraviolet, 3 Coral, 4 Amber gold, 5 Lagoon teal, 6 Rose, 7 Forest, 8 Graphite and spark, 9 Cobalt, 10 Plum.

Ranked top 3 (reasons in the Overview spec): **1 Ultraviolet** `#7C3AED`, **2 Lagoon teal** `#0B7285`, **3 Plum** `#7A2E65`. All three carry white text on the fill at AA or better, have no hue overlap with amber or red, and work on the black closing section through a lighter on-dark token. The mockups are set to Ultraviolet in one `:root` block per file; `?accent=violet`, `lagoon`, or `plum` on `landing.html` previews the others, and `docs/specs/mockups/colors/landing-<name>.html` opens each directly.

How the landing uses the tokens (names, not hex, so the choice stays a one-block change):
| Token | Used for on the landing |
| --- | --- |
| `accent` | Primary buttons, nav "Get started", logo tile, active tour tab pill on mobile, "Update data" chip inside the hero visual |
| `on-accent` | Text on any `accent` fill. White for dark fills (Ultraviolet, Plum, Lagoon); near-black for light fills |
| `accent-strong` | Net worth line, budget progress fill, tour progress bar, account wires, focus ring |
| `accent-soft` | Read-only note in the Connect panel |
| `accent-tint` | Past-month bars when charts appear |
| `accent-ink` | Eyebrows, text links ("Create an account" on white), small arrows |
| `accent-dark`, `on-accent-dark` | Primary button and text link on the black closing section |

Budget status uses the shared palette: On track is a neutral chip, "On pace to go over" is amber, "Over by $12" is red; positive deltas are ink text with a small `accent-ink` arrow. Single place to change in code: the Tailwind brand tokens in `frontend/src/index.css` (`@theme`, `--color-brand-*`); components use `brand-*` utilities, never raw hex.

## Hero copy
- Headline (locked by the human): "Personal finance, simplified."
- Subhead: ten options are rendered under the locked headline in `subheads.html`, ranked below. The mockups use option 1.

### Subhead options
Every option says "update" (not "automatic") and avoids "all" and "everything linked" claims. Word counts are in `subheads.html`.
| # | Subhead |
| --- | --- |
| 1 | Your home base for money. Update here instead of checking each account, and see the whole picture. |
| 2 | Stop checking every account. Update your data here and get the whole picture. |
| 3 | Your home base for budgets, spending, and net worth. One update, one clear picture. |
| 4 | One home base for your money. Update here instead of checking each account. |
| 5 | Link your accounts once. Update here, and see spending, budgets, and net worth together. |
| 6 | Your accounts, one home base. Update once and see where you stand. |
| 7 | No more logging in to each account. Update your data here and see the whole picture. |
| 8 | Check in here, not everywhere. One update shows your spending, budgets, and net worth. |
| 9 | The home base for the money you have linked. One update, the whole picture. |
| 10 | Your home base for personal finance. Update once, see what you linked together, and plan the month. |

Ranked top 3:
1. **Option 1.** It carries the whole message in one pass: home base, update here, no checking each account, the whole picture. Two short sentences, the first names the idea and the second gives the benefit. It uses the human's own wording. Weakness: three lines at 28px; "the whole picture" means the accounts the user linked, which the Connect step and Security section make clear.
2. **Option 4.** The shortest version that keeps both "home base" and the no-checking idea (12 words). Loses "whole picture". Fits one or two lines, so it is the mobile subhead in `landing-mobile.html`.
3. **Option 2.** The most direct statement of the benefit. Loses "home base", and opening with "Stop" can read as scolding.

Recommendation: option 1 on desktop, option 4 on mobile if the human wants it shorter there.

## The "one update, whole picture" message elsewhere
- **Hero visual** (below the buttons, above the product shot): a checking account ($8,240), a credit card ($1,320 owed), and a savings account ($4,240) listed on the left; three dashed wires, gently animated, converge on one FinSight card on the right showing net worth ($48,210), "Updated 9:41 AM", and an "Update data" pill. Caption: "Three accounts. One update. One view." The numbers match the product shot below (Cash $12,480 is checking plus savings; Credit owed $1,320). On mobile the three accounts sit in a row, the wires converge downward, and the FinSight card is below. Static fallback under reduced motion. The wires are decorative (`aria-hidden`); the group has an `aria-label` describing the flow.
- **Statement section**: "Money is simpler when it is all in one place." with the sub "Connect your accounts once. Update here, see where you stand, and plan the month."
- **First tour step (Connect)**: "Link your accounts once through Plaid. After that, one update here replaces checking each one. Read-only, so FinSight can see activity but never move money."
- **Closing section**: "Start with a clear picture." with the sub "Link your accounts once. One update here, and you know where you stand."

## Section structure and copy
Copy is final unless the human edits it. No em-dashes anywhere.
1. **Nav** (sticky, translucent blur): logo, "What it does", "Security", "Questions", "Sign in", accent pill "Get started". Signed-out only; no email or account menu.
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
- New small components under `src/components/` (for example `LandingTour`, `LandingAccountsFlow`, `RevealOnScroll`), one folder each; Intersection Observer in a hook under `src/hooks/`. The flow visual is plain markup plus an SVG, with CSS animation.
- Product panels reuse real component visuals with synthetic data; no API calls on the landing page.
- Marketing nav in `Navbar.tsx`: accent "Get started" button. The rest of the Navbar work (account menu) is in the Overview spec.
- Dark mode: new sections keep `dark:` variants; the closing section is already dark. Mockups show light only.

## Non-goals
- No new dependencies, fonts, icon libraries, or animation libraries (CSS transitions and keyframes, `position: sticky`, Intersection Observer only).
- No changes to auth, Plaid Link hook, token handling, or deploy config.
- No claims of real money movement, guaranteed bank coverage, pricing, regulated advice, or automatic syncing.
- No Apple branding, assets, or fonts.

## Data needs
None from the backend. Demo availability uses existing `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` (public, sandbox only).

## Acceptance criteria
1. Given a signed-out visitor at 1280 and 390 wide, when `/` loads, then the first viewport shows the headline, subhead, and a primary button, with no horizontal scroll.
2. Given the landing DOM text, when scanned in a test, then it has no em-dash, no "sandbox demo" badge, no "not real" heading, no "automatic" or "automatically", no "all your accounts", and no unverifiable numeric claim.
3. Given the page, then sections appear in this order: hero (headline, subhead, buttons, accounts-to-one-view visual, product shot), statement, tour, security, questions, closing, footer; there are no tech-stack pills.
4. Given the tour at 1280, when the visitor scrolls through it, then exactly one of the 5 steps and one panel is active at a time, in order, the progress bar advances, and clicking a step makes it active.
5. Given 390 wide, when a tab is tapped, then its panel and caption replace the previous ones; the tab strip scrolls horizontally without page overflow.
6. Given `prefers-reduced-motion: reduce`, then reveal, panel, and wire animations do not play and all content is visible.
7. Given `demoCredentialsConfiguredOnBuild` is false, then the primary button is "Create an account" and no warning banner shows; when true, "Try the demo" signs in as today.
8. Given keyboard only, then every step, tab, and button is reachable and shows a visible focus ring; tour panels have accessible names; the flow visual has an `aria-label` and its wires are `aria-hidden`.
9. Given a Lighthouse or axe check on `/`, then there are no critical accessibility violations and text contrast meets WCAG AA.
10. Given the repo, when `cd frontend && npx tsc -b && npm run lint && npm run build` run, then all pass and `git diff` shows no changes to `package.json` or `package-lock.json`, no `fetch`, `axios.create`, `any`, or `localStorage`.
11. Given the final screenshots set (below), then the human can compare each against the mockups before approving the PR.
12. Given the locked headline, then the hero `h1` reads exactly "Personal finance, simplified." and the subhead matches the option the human picked; the page `<title>` and Open Graph title use the same headline.
13. Given the landing buttons and pills, then every `accent` fill uses `on-accent` text, and every accent-colored text or link on a white or light gray surface uses `accent-ink`. Whatever color is chosen, the ratios in the Overview spec tables hold for it.
14. Given the Plan panel and the hero product shot, then On track is a neutral chip, warnings are amber, over is red, positive deltas use no green, and every status has a text label.
15. Given the landing source, then it contains no raw hex for the accent; colors come from the Tailwind `brand-*` tokens in `src/index.css`.
16. Given the signed-out nav, then it shows no email and no account menu.
17. Given the hero at 1280, then the accounts-to-one-view visual shows three account rows (checking, credit card, savings) with demo balances, three wires, and one FinSight card, with the caption "Three accounts. One update. One view."; at 390 the rows sit side by side above the card and nothing overflows.
18. Given the first tour step and the closing section, then each contains the "one update" idea in the wording above, and neither uses "automatic".

## How to verify visually
Agents run the real frontend (`npm run dev`) under Playwright with `/api` mocked using sandbox fixtures, and attach screenshots to the PR. Do not design the harness here; capture:
- Routes and states: `/` signed out with demo configured, and with demo not configured; light and dark mode.
- Viewports: 1280x800, 1024x768, 390x844.
- Scroll positions: top (hero with the flow visual); statement; each of the 5 tour steps (screenshot after the panel transition ends); security; closing; footer.
- Reduced motion on, once at 1280 (wires static).
- Interaction: click a tour step; at 390 tap each tab.
- The chosen accent color, plus one screenshot in each of the other top 3 colors to confirm the swap is a token change only.
- Checks: no horizontal overflow, no console errors, no unmocked network request.

## Risks
- Human gates: none required if built as scoped. No migration, no dependency, no new env var, no auth change. A real Plaid brand asset or demo video would be a new asset decision.
- Honesty: the Connect panel and the hero visual are illustrations with sample accounts; keep "Secured by Plaid" accurate and imply no specific bank. "The whole picture" covers only linked accounts, so the Connect step and Security section must stay as written. Subheads avoid "automatic" because syncing is manual and limited to once per hour.
- Color: coral, amber gold, rose, and the graphite spark sit near the red or amber status colors; they are not recommended (see the Overview spec). Light fills (coral, gold) need dark text; white on them fails.
- Sticky pinned tours can feel hijacked on slow devices; mitigated by native scrolling, click-to-jump, and a reduced-motion fallback.
- Reviewer: the README still says "Personal finance, decoded by AI"; align in a separate docs change.
- Sandbox wording: the human asked to drop sandbox framing. One quiet footer line and the "Which banks work?" answer stay because the app genuinely runs on Plaid's test banks today. Reconsider before inviting real users.

## Open questions for the human
1. Accent color: pick from the ten (recommended: Ultraviolet, then Lagoon teal, then Plum).
2. Subhead: pick from the ten (recommended: option 1 on desktop, option 4 on mobile).
3. Primary CTA: lead with "Try the demo" (recommended, no signup friction) or "Create an account"?
4. Product tour scroll-pinned on desktop with tabs on mobile (recommended) or simple tabs everywhere?
5. Hero flow visual: keep it with sample account names and balances (recommended; it is the clearest way to show "one update, whole picture") or replace it with a plain line of text?

Decided by product (cosmetic, change on request): the shorter Search line until engineering confirms filters; the quiet test-bank footer line stays.

## Recommended extras
Each can be accepted or dropped on its own.
- **Auth pages match the landing** (Login, Register): same type scale, centered single card, accent demo button. Rationale: the first click after the landing should not feel like a different product.
- **Public `/about` page** for the engineering story (stack, source). Rationale: removes the tech-stack section from the landing without losing it for reviewers.
- **Open Graph preview image and page title** from the hero. Rationale: shared links look professional. Needs a static image asset only.
- **"What changed" email or notification** after an update (roadmap, not built, not advertised). Rationale: extends the home-base idea to people who do not open the site daily.
