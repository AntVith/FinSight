# Spec: Landing page redesign

- Slug: landing-redesign
- Status: draft (revision 2: mint accent, headline options)
- Mockups (open in a browser): `docs/specs/mockups/landing-redesign/landing.html` (1280), `landing-mobile.html` (390), `headlines.html` (all headline options side by side). Index: `docs/specs/mockups/README.md`.
- Supersedes the landing half of `docs/specs/landing-overview-redesign.md`. The Overview half is `docs/specs/overview-redesign.md`, which also holds the full token table, status palette, and the shared dashboard chrome (account menu, Update data button).

## Problem
The current landing page leads with "Ditch the spreadsheets" and a technical sentence about Plaid and Claude, so a first-time visitor cannot tell in one glance that FinSight is a place to understand and plan personal finance. It spends a third of its length on a tech-stack section aimed at engineers and never shows the product doing anything. The bar is the clarity of apple.com: huge confident type, few words per screen, one idea per section, product imagery doing the explaining.

## Goal
In five seconds a visitor knows what FinSight is (one calm place for spending, budgets, and net worth) and can start. By the end of the scroll they have seen how accounts connect, how budgets work, how transactions are searched, net worth, and insights.

## Audience
Primary: people who want a simple way to understand their money. Secondary: reviewers and engineers, served by footer links only (View source, Talk to the engineer), not by a tech-stack section.

## Design principles
1. One idea per screen. Each section has one headline and at most one sentence.
2. Type does the talking: 88px hero and 64px section headlines on desktop (44px and 36px on mobile), tight tracking, system font stack, weight 700 for headlines.
3. The product is the imagery. Every visual is built from real UI patterns (cards, budget bars, transaction rows, net worth line) with demo numbers. No stock art, no gradient blobs, no illustrations.
4. Restraint: white and light gray surfaces, near-black ink, one mint accent, one black closing section.
5. Whitespace: 160px of vertical padding between sections on desktop, 88px on mobile.
6. Motion with purpose: content fades up once as it enters (Intersection Observer); the product tour is scroll-driven. Everything respects `prefers-reduced-motion`. No animation library.
7. Real, not staged: no sandbox badge, no "not real" section. Describe only what exists today. Do not claim automation that is manual today (the Update data button is a manual action, limited to once per hour).

## Design tokens: mint accent
Mint is light, so it is a fill with dark ink on top, never white text. Darker tokens carry text and thin marks on white. The full table, contrast ratios, and dark-mode rules are in `docs/specs/overview-redesign.md`; the summary:

| Token | Hex | Used for on the landing |
| --- | --- | --- |
| `accent` | `#34D8A4` | Primary buttons ("Try the demo", "Get started"), active tour tab pill on mobile, logo tile; on the black closing section also the "Create an account" link |
| `on-accent` | `#0B1F1A` | Text on any `accent` fill. 9.4 to 1 on `accent`; white on `accent` is 1.8 to 1 and is never used |
| `accent-strong` | `#10A57C` | Net worth line, budget progress fill, tour progress bar, focus ring (3.1 to 1 on white) |
| `accent-soft` | `#DDF8EE` | Read-only note in the Connect panel |
| `accent-tint` | `#A9E9D1` | Past-month bars when charts appear |
| `accent-ink` | `#0B7A5C` | Eyebrows, text links ("Create an account" on white), small arrows. 5.3 to 1 on white, 4.9 to 1 on `#F5F5F7`, 4.7 to 1 on `accent-soft` |

Budget status in the tour uses the shared palette: On track is a neutral chip (green is not used), "On pace to go over" is amber, "Over by $12" is red; positive deltas are ink text with a small `accent-ink` arrow.

Single place to change: the app's Tailwind brand tokens in `frontend/src/index.css` (`@theme`, `--color-brand-*`). Components use `brand-*` utilities, not raw hex. Changing them recolors the whole app, so existing white-on-brand fills and purple gradients must be audited (see the Overview spec, Risks).

## Section structure and copy
Desktop headings below; copy is final unless the human edits it. No em-dashes anywhere. The hero headline and subhead come from "Headline options" below; the mockups use the top-ranked pair.

1. **Nav** (sticky, translucent blur): logo, "What it does", "Security", "Questions", "Sign in", mint pill button "Get started". Signed-out only; it carries no email or account menu. (The signed-in account menu is specified in the Overview spec.)
2. **Hero**: headline and subhead per the recommendation (mockup: "Personal finance, simplified." with "Budgets, transactions, and net worth in one clean view, with plain-language insights."). Buttons "Try the demo" (primary mint, shown only when demo credentials are configured on the build, else primary becomes "Create an account") and text link "Create an account". Below, a large framed product shot of the real Overview (KPI strip, net worth line, budgets) at about 1120px wide. On mobile the subhead may drop its second clause.
3. **Statement**: "Money is simpler when it is all in one place." Sub: "Connect your accounts once. See everything, understand it, and plan the month."
4. **Product tour** (scroll-pinned, 5 steps; the heart of the page). Left: step list with one active step expanded; right: framed product panel that swaps. Progress bar under the list. Clicking a step scrolls to it. On mobile: a horizontally scrolling tab strip (active tab is a mint pill) and one panel at a time.
   - Connect: "Link your bank through Plaid. Read-only, so FinSight can see activity but never move money." Panel: Plaid Link style modal ("Choose your bank", three generic institutions, a read-only note, "Secured by Plaid"). It is an illustration of the flow, not the real Plaid UI; no Plaid logo asset is used unless Plaid's brand guidelines are confirmed.
   - Plan: "Set a monthly limit for any category and see how you are pacing." Panel: budget lines with status chips (On track, On pace to go over, Over by $12).
   - Search: "Every transaction in one list. Filter by category, date, or merchant." Panel: search field with results. Engineering must confirm which filters exist today and trim this sentence to match.
   - Grow: "Watch your net worth over time, estimated from your accounts." Panel: net worth line.
   - Understand: "Plain-language summaries of what changed, so nothing surprises you." Panel: three insight cards plus "Summaries describe your data. They are not financial advice."
5. **Security**: eyebrow "Security", headline "Connected, never in control." Sub "Accounts link through Plaid. FinSight gets read-only access and never sees your bank password." Three short columns: Read-only; Encrypted tokens ("Access tokens are stored encrypted and never shown in logs."); Plain summaries.
6. **Questions** (three, no accordion): Can I try it first? ("Yes. The demo opens a ready-made account, no signup needed."); Is this financial advice? ("No. Summaries describe your own data."); Which banks work? ("Banks supported by Plaid. Today FinSight runs against Plaid's test banks.").
7. **Closing**: black section, "Start with a clear picture." Same two actions; the primary is mint with `on-accent` text, the link is `accent`.
8. **Footer**: copyright, "View source", "Talk to the engineer", and one quiet line: "Currently connected to Plaid's test banks. No real accounts are used."

Removed: sandbox badge, "Real vs not real" section, tech-stack pills, "Built like a product" cards, dashed product placeholder, amber "Demo login is not configured" banner in the hero (when demo is not configured, simply show "Create an account" as primary).

## Headline options
All 14 are rendered in `docs/specs/mockups/landing-redesign/headlines.html`, each with its recommended subhead, both buttons, and the mint accent, so they can be compared by eye. Options 1 to 11 are the human's list (option 1 is the human's own idea); 12 to 14 were added by product.

Subhead raw material, with two honesty fixes. "Everything else is automatic" is not true today (syncing is a manual, once-an-hour action), and "in minutes" is an unverifiable number, so both are reworded.
- A: "Link your accounts once. Everything else is automatic." becomes "Link your accounts once, then see spending, budgets, and net worth together."
- B: "Budgets, transactions, and net worth in one clean view, with plain-language insights." (kept as written; every part exists today)
- C: "Connect your banks securely and get a clear picture in minutes." becomes "Connect your banks securely and see spending, budgets, and net worth together."
- D: "One place for your accounts, your plan, and what changed this week." becomes "...and what changed." (insights are not weekly)

| # | Headline | Recommended subhead | Tone |
| --- | --- | --- | --- |
| 1 | Personal finance, simplified. | Budgets, transactions, and net worth in one clean view, with plain-language insights. | Plain and direct; names the category in four words. |
| 2 | All your money. One calm place. | Link your accounts once, then see spending, budgets, and net worth together. | Warm and confident; two beats like a keynote. |
| 3 | Know where you stand. | Your accounts, your plan, and what changed, in one clean view. | Reassuring and personal; needs the subhead to name the category. |
| 4 | Your money, in focus. | Budgets, transactions, and net worth, brought into one clear picture. | Polished, a little camera-brand; familiar phrasing. |
| 5 | Finally, a clear view of your money. | Connect your banks securely and see spending, budgets, and net worth together. | Relieved and empathetic; long, wraps to three lines. |
| 6 | See it. Plan it. Grow it. | Transactions, budgets, and net worth in one place, with insights in plain language. | Energetic, action-first; "Grow it" hints at returns the app does not manage. |
| 7 | Money, made clear. | Link your accounts once. Everything lives in one view. | Crisp and neutral; safe but generic. |
| 8 | Your whole financial life, at a glance. | Accounts, budgets, and net worth together, with plain-language insights. | Ambitious; "whole" promises more than linked banks cover. |
| 9 | The clearest view of your money. | Connect your banks securely and see where everything stands. | Confident; an unverifiable superlative. |
| 10 | Everything money, in one place. | One place for your accounts, your plan, and what changed. | Casual and functional; closest to "home base". |
| 11 | Money finally makes sense. | Plain-language insights on top of a clean view of every account. | Bold, a little salesy; implies the visitor is confused today. |
| 12 | Finance, without the noise. | Budgets, transactions, and net worth, shown plainly. | Calm and editorial; speaks to people tired of cluttered apps. |
| 13 | A calmer way to see your money. | Connect your accounts once and keep spending, budgets, and net worth in one place. | Gentle; keeps the calm idea without claiming "all". |
| 14 | Your money, plainly. | One clean view of your accounts, your budgets, and what changed. | Understated and quick; pairs well with the product shot below. |

### Ranked top 3
1. **Personal finance, simplified.** (human's idea, option 1). It passes the five-second test on its own: it names the category and the promise, with no metaphor to decode. It matches how the human described the product. It makes no claim the product cannot keep, and it wraps into two balanced lines at 88px. Weakness: "simplified" is a common word in this space, so the product shot and subhead must do the differentiating.
2. **All your money. One calm place.** (option 2). The best voice of the set: two short beats, and it carries the "one home" and "calm" ideas in six words. Weakness: "All your money" overstates what a visitor will have linked (cash, cards, maybe investments), and it does not name the category by itself.
3. **Know where you stand.** (option 3). The strongest emotional hook and the most Apple-like cadence. Weakness: without the subhead it could be a fitness or career app, so it only works if the subhead names budgets, accounts, and net worth right under it.

Recommendation: ship option 1 with subhead B. It is the clearest and the safest to verify. Keep option 2 as the closing-section variant if the human wants warmth later ("All your money. One calm place." is a good final headline above "Start with a clear picture."). The mockups `landing.html` and `landing-mobile.html` use option 1.

## Scope
- Rework `Landing.tsx`, `LandingPreview`, `LandingNarrativeStack`, `data/landingMock`, and their tests.
- New small components under `src/components/` (for example `LandingTour`, `RevealOnScroll`) following one folder per component; Intersection Observer in a hook under `src/hooks/`.
- Product panels reuse real component visuals with synthetic data; no API calls on the landing page.
- Marketing nav in `Navbar.tsx`: mint "Get started" button with `on-accent` text. The rest of the Navbar work (account menu) is in the Overview spec.
- Dark mode: new sections keep `dark:` variants; the closing section is already dark. Mockups show light only.

## Non-goals
- No new dependencies, fonts, icon libraries, or animation libraries (CSS transitions, `position: sticky`, Intersection Observer only).
- No changes to auth, Plaid Link hook, token handling, or deploy config.
- No claims of real money movement, guaranteed bank coverage, pricing, regulated advice, or automatic syncing.
- No Apple branding, assets, or fonts.

## Data needs
None from the backend. Demo availability uses existing `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` (public, sandbox only).

## Acceptance criteria
1. Given a signed-out visitor at 1280 and 390 wide, when `/` loads, then the first viewport shows the headline, subhead, and a primary button, with no horizontal scroll.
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
12. Given the chosen headline (the human's pick from "Headline options"), then the hero `h1` and subhead match that row exactly, and the page `<title>` and Open Graph title use the same headline.
13. Given the landing buttons and pills, then every mint (`accent`) fill uses `on-accent` text, none uses white text, and every mint-colored text or link on a white or light gray surface uses `accent-ink`.
14. Given the Plan panel and the hero product shot, then On track is a neutral chip, warnings are amber, over is red, positive deltas use no green, and every status has a text label.
15. Given the landing source, then it contains no raw hex for the accent; colors come from the Tailwind `brand-*` tokens in `src/index.css`.
16. Given the signed-out nav, then it shows no email and no account menu.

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
- Honesty: the Connect panel is an illustration; keep the label "Secured by Plaid" accurate and avoid implying a specific bank is supported. A later `/about` page is the place for engineering detail. Subheads avoid "automatic" and "in minutes" for the same reason.
- Mint contrast: white text on mint fails (1.8 to 1), and mint text on white fails. Reviewers should reject either; the token table is the rule.
- Sticky pinned tours can feel hijacked on slow devices; mitigated by native scrolling (no scroll-jacking), click-to-jump, and reduced-motion fallback.
- Reviewer: the README still says "Personal finance, decoded by AI"; align in a separate docs change.
- Sandbox wording: the human asked to drop sandbox framing. One quiet footer line and the "Which banks work?" answer stay, because the app genuinely runs on Plaid's test banks today and a first real user could be misled otherwise. Reconsider before inviting real users.

## Open questions for the human
1. Hero headline: pick one from the table (recommended: 1, "Personal finance, simplified.", with subhead B). Should option 2 become the closing headline?
2. Primary CTA: lead with "Try the demo" (recommended, no signup friction) or "Create an account"?
3. Product tour as scroll-pinned (recommended on desktop, tabs on mobile) or simple tabs on every viewport (simpler to build and test)?
4. Search copy: confirm what filters exist, or keep the line to "Every transaction in one list, searchable." Recommended: the shorter line until engineering confirms.
5. Keep the quiet test-bank footer line and FAQ answer until real banks are live? Recommended: yes.

## Recommended extras
Each can be accepted or dropped on its own.
- **Auth pages match the landing** (Login, Register): same type scale, centered single card, mint demo button. Rationale: the first click after the landing should not feel like a different product.
- **Public `/about` page** for the engineering story (stack, source). Rationale: removes the tech-stack section from the landing without losing it for reviewers.
- **Open Graph preview image and page title** from the hero. Rationale: shared links look professional. Needs a static image asset only.
