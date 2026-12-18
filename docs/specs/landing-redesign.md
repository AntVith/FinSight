# Spec: Landing page redesign

- Slug: landing-redesign
- Status: draft
- Mockups (open in a browser): `docs/specs/mockups/landing-redesign/landing.html` (1280), `landing-mobile.html` (390). Index: `docs/specs/mockups/README.md`.
- Supersedes the landing half of `docs/specs/landing-overview-redesign.md`. The Overview half is `docs/specs/overview-redesign.md`.

## Problem
The current landing page leads with "Ditch the spreadsheets" and a technical sentence about Plaid and Claude, so a first-time visitor cannot tell in one glance that FinSight is a home base for personal finance. It spends a third of its length on a tech-stack section aimed at engineers and never shows the product doing anything. The bar is the clarity of apple.com: huge confident type, few words per screen, one idea per section, product imagery doing the explaining.

## Goal
In five seconds a visitor knows what FinSight is (one calm place for spending, budgets, and net worth) and can start. By the end of the scroll they have seen how accounts connect, how budgets work, how transactions are searched, net worth, and insights.

## Audience
Primary: people who want a simple way to understand their money. Secondary: reviewers and engineers, served by footer links only (View source, Talk to the engineer), not by a tech-stack section.

## Design principles
1. One idea per screen. Each section has one headline and at most one sentence.
2. Type does the talking: 88px hero and 64px section headlines on desktop (44px and 36px on mobile), tight tracking, system font stack, weight 700 for headlines.
3. The product is the imagery. Every visual is built from real UI patterns (cards, budget bars, transaction rows, net worth line) with demo numbers. No stock art, no gradient blobs, no illustrations.
4. Restraint: white and light gray surfaces, near-black ink, one blue accent, one black closing section.
5. Whitespace: 160px of vertical padding between sections on desktop, 88px on mobile.
6. Motion with purpose: content fades up once as it enters (Intersection Observer); the product tour is scroll-driven. Everything respects `prefers-reduced-motion`. No animation library.
7. Real, not staged: no sandbox badge, no "not real" section. Describe only what exists today.

## Section structure and copy
Desktop headings below; copy is final unless the human edits it. No em-dashes anywhere.

1. **Nav** (sticky, translucent blur): logo, "What it does", "Security", "Questions", "Sign in", pill button "Get started".
2. **Hero**: headline "Your home base for personal finance." Subline "Spending, budgets, and net worth in one calm place. Simple by design." Buttons "Try the demo" (primary, shown only when demo credentials are configured on the build, else primary becomes "Create an account") and text link "Create an account". Below, a large framed product shot of the real Overview (KPI strip, net worth line, budgets) at about 1120px wide.
3. **Statement**: "Money is simpler when it is all in one place." Sub: "Connect your accounts once. See everything, understand it, and plan the month."
4. **Product tour** (scroll-pinned, 5 steps; the heart of the page). Left: step list with one active step expanded; right: framed product panel that swaps. Progress bar under the list. Clicking a step scrolls to it. On mobile: a horizontally scrolling tab strip and one panel at a time.
   - Connect: "Link your bank through Plaid. Read-only, so FinSight can see activity but never move money." Panel: Plaid Link style modal ("Choose your bank", three generic institutions, a read-only note, "Secured by Plaid"). It is an illustration of the flow, not the real Plaid UI; no Plaid logo asset is used unless Plaid's brand guidelines are confirmed.
   - Plan: "Set a monthly limit for any category and see how you are pacing." Panel: budget lines with status chips (On track, On pace to go over, Over by $12).
   - Search: "Every transaction in one list. Filter by category, date, or merchant." Panel: search field with results. Engineering must confirm which filters exist today and trim this sentence to match.
   - Grow: "Watch your net worth over time, estimated from your accounts." Panel: net worth line.
   - Understand: "Plain-language summaries of what changed, so nothing surprises you." Panel: three insight cards plus "Summaries describe your data. They are not financial advice."
5. **Security**: eyebrow "Security", headline "Connected, never in control." Sub "Accounts link through Plaid. FinSight gets read-only access and never sees your bank password." Three short columns: Read-only; Encrypted tokens ("Access tokens are stored encrypted and never shown in logs."); Plain summaries.
6. **Questions** (three, no accordion): Can I try it first? ("Yes. The demo opens a ready-made account, no signup needed."); Is this financial advice? ("No. Summaries describe your own data."); Which banks work? ("Banks supported by Plaid. Today FinSight runs against Plaid's test banks.").
7. **Closing**: black section, "Start with a clear picture." Same two actions.
8. **Footer**: copyright, "View source", "Talk to the engineer", and one quiet line: "Currently connected to Plaid's test banks. No real accounts are used."

Removed: sandbox badge, "Real vs not real" section, tech-stack pills, "Built like a product" cards, dashed product placeholder, amber "Demo login is not configured" banner in the hero (when demo is not configured, simply show "Create an account" as primary).

## Scope
- Rework `Landing.tsx`, `LandingPreview`, `LandingNarrativeStack`, `data/landingMock`, and their tests.
- New small components under `src/components/` (for example `LandingTour`, `RevealOnScroll`) following one folder per component; Intersection Observer in a hook under `src/hooks/`.
- Product panels reuse real component visuals with synthetic data; no API calls on the landing page.
- Dark mode: new sections keep `dark:` variants; the closing section is already dark. Mockups show light only.

## Non-goals
- No new dependencies, fonts, icon libraries, or animation libraries (CSS transitions, `position: sticky`, Intersection Observer only).
- No changes to auth, Plaid Link hook, token handling, or deploy config.
- No claims of real money movement, guaranteed bank coverage, pricing, or regulated advice.
- No Apple branding, assets, or fonts.

## Data needs
None from the backend. Demo availability uses existing `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` (public, sandbox only).

## Acceptance criteria
1. Given a signed-out visitor at 1280 and 390 wide, when `/` loads, then the first viewport shows the headline, subline, and a primary button, with no horizontal scroll.
2. Given the landing DOM text, when scanned in a test, then it has no em-dash, no "sandbox demo" badge, no "not real" heading, and no unverifiable numeric claim.
3. Given the page, then sections appear in this order: hero with product shot, statement, tour, security, questions, closing, footer; there are no tech-stack pills.
4. Given the tour at 1280, when the visitor scrolls through it, then exactly one of the 5 steps and one panel is active at a time, in order, the progress bar advances, and clicking a step makes it active.
5. Given 390 wide, when a tab is tapped, then its panel and caption replace the previous ones; the tab strip scrolls horizontally without page overflow.
6. Given `prefers-reduced-motion: reduce`, then reveal and panel animations do not play and all content is visible.
7. Given `demoCredentialsConfiguredOnBuild` is false, then the primary button is "Create an account" and no warning banner shows; when true, "Try the demo" signs in as today.
8. Given keyboard only, then every step, tab, and button is reachable and shows a visible focus ring; tour panels have accessible names; product illustrations have `aria-label` or `aria-hidden` as appropriate.
9. Given a Lighthouse or axe check on `/`, then there are no critical accessibility violations and text contrast meets WCAG AA.
10. Given the repo, when `cd frontend && npx tsc -b && npm run lint && npm run build` run, then all pass and `git diff` shows no changes to `package.json` or `package-lock.json`, no `fetch`, `axios.create`, `any`, or `localStorage`.
11. Given the final screenshots set (below), then the human can compare each against the mockups before approving the PR.

## How to verify visually
Agents run the real frontend (`npm run dev`) under Playwright with `/api` mocked using sandbox fixtures, and attach screenshots to the PR. Do not design the harness here; capture:
- Routes and states: `/` signed out with demo configured, and with demo not configured; light and dark mode.
- Viewports: 1280x800, 1024x768, 390x844.
- Scroll positions: top; statement; each of the 5 tour steps (screenshot after the panel transition ends); security; closing; footer.
- Reduced motion on, once at 1280.
- Interaction: click a tour step; at 390 tap each tab.
- Checks: no horizontal overflow, no console errors, no unmocked network request.

## Risks
- Human gates: none required if built as scoped. No migration, no dependency, no new env var, no auth change. If the human wants a real Plaid brand asset or a real demo video, that is a new asset decision.
- Honesty: the Connect panel is an illustration; keep the label "Secured by Plaid" accurate and avoid implying a specific bank is supported. A later `/about` page is the place for engineering detail.
- Sticky pinned tours can feel hijacked on slow devices; mitigated by native scrolling (no scroll-jacking), click-to-jump, and reduced-motion fallback.
- Reviewer: the README still says "Personal finance, decoded by AI"; align in a separate docs change.
- Sandbox wording: the human asked to drop sandbox framing. One quiet footer line and the "Which banks work?" answer stay, because the app genuinely runs on Plaid's test banks today and a first real user could be misled otherwise. Reconsider before inviting real users.

## Open questions for the human
1. Hero headline: "Your home base for personal finance." (recommended; names the category in your words), or "Personal finance, made simple."?
2. Primary CTA: lead with "Try the demo" (recommended, no signup friction) or "Create an account"?
3. Product tour as scroll-pinned (recommended on desktop, tabs on mobile) or simple tabs on every viewport (simpler to build and test)?
4. Search copy: confirm what filters exist, or keep the line to "Every transaction in one list, searchable." Recommended: the shorter line until engineering confirms.
5. Keep the quiet test-bank footer line and FAQ answer until real banks are live? Recommended: yes.

## Recommended extras
Each can be accepted or dropped on its own.
- **Auth pages match the landing** (Login, Register): same type scale, centered single card, demo button. Rationale: the first click after the landing should not feel like a different product.
- **Public `/about` page** for the engineering story (stack, source). Rationale: removes the tech-stack section from the landing without losing it for reviewers.
- **Open Graph preview image and page title** from the hero. Rationale: shared links look professional. Needs a static image asset only.
