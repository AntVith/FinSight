> Superseded by `docs/specs/landing-redesign.md` and `docs/specs/overview-redesign.md`. Kept for history.

# Spec: Landing page and Overview redesign

- Slug: landing-overview-redesign
- Status: draft
- Mockups (open in a browser, no server needed): `docs/specs/mockups/landing-overview-redesign/landing.html` (1280 wide), `overview.html` (1280 wide), `landing-mobile.html` (390 wide)

## Problem
The landing page leads with "Ditch the spreadsheets. Take command of your finances with one click." and a technical sentence about Plaid and Claude. A first-time visitor cannot tell in one glance that FinSight is a home base for personal finance, and the page never says plainly that it is a sandbox with no real money. It spends a third of its length on a tech-stack section aimed at engineers. Separately, the Overview has no net worth view and no budgets, even though budgets now exist (`DashboardBudgets.tsx`, `GET /api/budgets`). The "Spending by month" chart (`InsightTrendChart`) is a grouped bar chart with five saturated Bootstrap colors per month, a legend, empty months, and an x-axis tick ("Dec (month to date)") that does not match the others.

## User value
- Visitors (prospective users, reviewers of the portfolio): understand the product and its sandbox nature in five seconds, and reach the demo in one click.
- Signed-in users: see net worth, budget status, and spending trend on the first screen without opening other tabs, and can tell at a glance whether they are on track.

## Audience
Primary: people curious about a simple personal finance tool who want to try it without risk. Secondary: hiring managers and engineers reviewing the project, served by a quiet "View source" and "Talk to the engineer" footer link, not by a tech-stack section in the main flow.

## Positioning and hero copy
Positioning line: **A home base for personal finance, simplified.** FinSight puts spending, budgets, net worth, and plain-language AI insights in one place.

Hero headline options (sentence case, no em-dashes):
- A (recommended): "Your home base for personal finance."
- B: "Personal finance, made simple."
- C: "All your money. One calm place."

Hero subline (recommended): "See your spending, budgets, and net worth in one calm place. FinSight explains what changed, in plain language, so money stops feeling complicated."

Sandbox badge above the headline: "Sandbox demo. Test data only, no real money."
Primary CTA: "Try the demo" (only when demo credentials are configured on the build; otherwise primary becomes "Create an account"). Secondary CTA: "Create an account". Under the buttons: "The demo opens a pre-filled test bank. No signup needed."

Copy rules: no "AI-powered" hype words, no unverifiable claims (no "12,000+ institutions" or "thousands of users"), no promises of features not built. "Plan" in the positioning means budgets with pace projection only. Roadmap items (alerts, digests, multi-account) are not advertised.

## Landing page, section by section
1. Navbar: logo, "Overview", "How it works", "About the sandbox", "Sign in", "Try the demo" button.
2. Hero: badge, headline, subline, two CTAs, one-line demo note. Centered, 76px headline on desktop (about 42px on mobile), one accent color, no gradient blobs.
3. Product shot: one large framed screenshot-style panel rendering the real Overview components with synthetic data (net worth line plus budgets), caption "Sample data from the demo bank. This is the same dashboard you see after you sign in." Replaces the dashed "Product preview" box and the existing ribbon.
4. "Your money, finally in one view": three large cards, each with a small live-looking visual: See where it goes (spending), Stay on plan (budgets with pace marker), Watch net worth grow.
5. Insights band (dark, full-width rounded panel): "Know what changed, without digging." Three example insight sentences in plain language.
6. How it works: three steps. Open the demo; See it all together; Stay on top of it.
7. About the sandbox: "Honest about what this is." Two columns, Real (working app, Plaid sandbox sync, Claude summaries, open source) and Not real (banks, money, people, financial advice). Three short FAQs: need a bank account, should I enter my real login (no), is the AI financial advice (no).
8. Final CTA: "Take a look around." with the same two buttons.
9. Footer: one line naming the stack, "View source", "Talk to the engineer", copyright year. The tech-stack pill rows and the "Built like a product, not a project" card grid are removed.

Dark mode: all new sections keep `dark:` variants as today. Mockups show light mode only.

## Overview layout (top to bottom)
1. Header: "Overview", as-of timestamp with "Sandbox data" suffix.
2. KPI strip (four cards, replaces or restyles `FinancialSummary`): Cash, Spent this month, Left in budgets, Credit owed.
3. Net worth card, full width: large current value, delta over the selected range, 3M/6M/1Y segmented control, one accent line with soft area fill and an end-point marker, "Estimated" label.
4. Row of two cards: Budgets (left) and Spending by month (right).
   - Budgets: total used vs total limit with a month-elapsed marker; up to four lines sorted by severity (over, warning, ok then by percent used) each with a progress bar, a status chip with text (not color alone: "Over by $12", "On pace to go over", "On track"), spent / limit, and projected month-end for warning lines; "Manage budgets" link to the Budgets tab; line showing `unbudgeted_spent`. Empty state: "Set a monthly limit to see how you are pacing" with a button to the Budgets tab.
   - Spending by month: see chart redesign below.
5. Insights card, full width (moves out of the sticky right column): summary sentence plus up to three flagged items with a colored dot and bold lead phrase.
6. Existing sections below, unchanged in this spec: category donut, top merchants, money flow, insight history, insight trend.

## Chart redesign: Spending by month
- One series per month: total settled spend, a single accent tint (light for past months, solid accent for the current month). No per-category colors on the bars, no legend.
- Current month: solid bar for spend so far plus a dashed outline up to the projected month-end (`spent / days_elapsed * days_in_month`, same formula as budgets), labeled "on pace $3.0k". X tick is just "Dec", bold and accent colored; "month to date" is explained in the legend ("December so far", "Projected month end"), so tick labels are uniform.
- Empty months: drop leading months with no spend (keep at least 3 months); interior zero months render as a flat baseline tick with "$0".
- Value labels above each bar in compact form ($2.8k). Tooltip shows exact dollars.
- Category drill-in: clicking or keyboard-activating a bar selects that month (default: current month); a list below shows the top 4 categories as horizontal bars in the same accent plus "Everything else", with dollar amounts. Uses data already returned by `GET /api/insights/trends` (`months[].categories`).
- Implementation stays on Recharts (`BarChart`, one `Bar`, `Cell` for the current month, `ReferenceLine`/custom label for the projection) with Tailwind utilities; no new dependency.
- Existing behaviors kept: loading, error, and empty states with the same copy; settled-only caveat note.

## Data needed
| Need | Source | Status |
| --- | --- | --- |
| Budgets, spent, projected, status, unbudgeted | `GET /api/budgets?month=` | Exists |
| Monthly totals and category split | `GET /api/insights/trends?months=` | Exists (final month is month to date) |
| Current balances per account | `GET /api/accounts` (`balance_current`, `type`) | Exists |
| Insight summary and flags | `GET /api/insights` | Exists |
| Net worth over time | none | Does not exist, see below |

### Net worth history: backend does not store balance history
Confirmed: migrations 001 to 005 contain no balance snapshot table. `finsight.accounts` (003) keeps only `balance_current` and `balance_available`, overwritten on each sync. No endpoint returns past balances. Options:

- **Option A (recommended for v1): derive backwards.** Start from today's net worth (assets: depository and investment; liabilities: credit and loan, from `balance_current`) and walk back through the synced transactions month by month, reversing each transaction's effect on its account. No migration. Frontend-only (a util beside `spendingFromTransactions`, or a new `GET /api/networth` route if engineering prefers server-side, which would need an `openapi.yaml` update). Limits: accurate only for depository and credit accounts, only back to the earliest synced transaction, ignores investment price moves and loan interest; must be labeled "Estimated". Engineering must confirm transactions carry an account reference and the Plaid sign convention (positive amount is outflow).
- **Option B: snapshot table.** New `finsight.balance_snapshots` (user, account, date, balance) written on each sync, and `seeddemo` backfills demo history. Accurate going forward, but the chart is empty or one point on day one and needs time (or backfill) to look good. This is a **DB migration, a human gate**. Not assumed by this spec.
- **Option C: A now, B later.** Ship derived history, add snapshots in a follow-up and prefer snapshots where they exist.

The acceptance criteria below are written for Option A. If the human picks B or C, criteria 7 and 8 get revised and a separate migration spec is needed.

## Scope
- Rework `Landing.tsx`, `LandingPreview`, `LandingNarrativeStack` to the structure above; update `data/landingMock` as needed; update `Landing.test.tsx` and related component tests.
- Add Net worth and Budgets cards to `DashboardOverview.tsx`; restyle KPI strip; move Insights to a full-width row.
- Replace `InsightTrendChart` visuals per the chart redesign.
- New shared types only in `src/types/index.ts`; all HTTP via `src/api/client.ts`.
- Update `README.md` only if a route is added.

## Non-goals
- No new backend routes or migrations unless the human chooses Option B (or a server-side Option A).
- No changes to auth, Plaid Link, token handling, or deploy config.
- No new UI kits, fonts, icon libraries, or chart libraries; no web font downloads (system font stack).
- No advertising of roadmap features (alerts, digests, multi-account, exports).
- No changes to the Transactions, Accounts, or Budgets views beyond a link target.
- Mockups are design references, not pixel specs; they are not shipped in the app bundle.

## Acceptance criteria
Each must be testable by a command, a test, or a concrete manual check.
1. Given a signed-out visitor at 1280px and 390px wide, when `/` loads, then the first viewport shows the headline "Your home base for personal finance." (or the option the human picks), the subline, a "Try the demo" or "Create an account" primary button, and the sandbox badge, with no horizontal scroll.
2. Given the landing page, when its text is scanned (`grep` on the rendered DOM text in a test), then it contains no em-dash character and no unverifiable numeric claim (no "12,000+").
3. Given the landing page, then it contains sections in this order: hero, product shot, three capability cards, insights band, how it works (3 steps), about the sandbox (Real and Not real lists plus 3 FAQs), final CTA, footer; and contains no tech-stack pill rows.
4. Given `demoCredentialsConfiguredOnBuild` is false, when the landing renders, then the primary CTA is "Create an account" and no amber "Demo login is not configured" banner appears inside the hero; when true, "Try the demo" logs in as today.
5. Given a signed-in user with transactions, when the Overview renders, then from top to bottom it shows KPI strip, Net worth, Budgets and Spending by month side by side at 1024px and wider (stacked below), then Insights, verified by DOM order in a test.
6. Given `GET /api/budgets` returns budgets, when the Overview renders, then the Budgets card shows total spent and total limit, a month-elapsed marker, at most 4 lines sorted over, then warning, then ok, each with a text status label, and `unbudgeted_spent`; given zero budgets it shows the empty state with a link to the Budgets tab; given a 500 it shows an error message with `role="alert"` and the rest of the Overview still renders.
7. Given accounts and transactions, when the Net worth card renders, then the current value equals assets minus liabilities from `balance_current`, the delta equals current minus the first point of the selected range, and the card is labeled "Estimated". Unit tests cover the derivation util with fixtures (depository only, depository plus credit, no transactions).
8. Given fewer than 2 months of history, when Net worth renders, then it shows the current value and the text "Not enough history yet" instead of a line; given the 3M/6M/1Y control, selecting a range changes the plotted points and is keyboard operable.
9. Given trends data, when Spending by month renders, then it draws one bar per month in a single accent family (no per-category colors, no Recharts `Legend`), the current month is visually distinct with a projected-month-end outline, and every x tick is a plain month abbreviation.
10. Given leading months with zero spend, when the chart renders, then they are omitted, with at least 3 months shown whenever 3 or more exist.
11. Given the chart, when a bar is clicked or focused and Enter or Space is pressed, then the category list below updates to that month and lists the top 4 categories plus "Everything else" summing to the month total; the current month is selected by default.
12. Given loading, error, and empty states for each new or changed card, then each renders its own message (existing copy retained for Spending by month), and axe-style checks find no unlabeled interactive elements (`aria-label` on charts and bars).
13. Given the repo, when `cd frontend && npx tsc -b && npm run lint && npm run build` and the frontend tests run, then all pass, and `git diff` shows no new entries in `package.json` or `package-lock.json`, no `fetch` or `axios.create`, no `any`, and no `localStorage` use.
14. Given dark mode is on, when the landing and Overview render, then text contrast stays readable (manual check in the browser at both themes; screenshots attached to the PR).

## Verification note (how the team can see it)
The human asked whether the team can run the site and look at it. Mockups are static and open directly in a browser. For the real app, the engineer or QA role can run `cd backend && go run ./cmd` and `cd frontend && npm run dev` against a throwaway Postgres, seed with `go run ./cmd/seeddemo`, and capture screenshots with a headless browser if one is available in the environment. This needs `.env` values (Plaid sandbox, `ENCRYPTION_KEY`, `JWT_SECRET`) that agents must not invent; if absent, the fallback is a frontend-only run using MSW fixtures (already a test dependency) to render the pages. Environment availability is not confirmed by this spec; engineering should report what it can run.

## Risks
- **Human gate, DB migration:** Option B (balance snapshots) requires `backend/db/migrations/006_*.sql`. Not included; decision below.
- **Human gate, dependencies:** none planned. Anything that adds to `package.json` (animation, icon, font packages) is out and would need approval.
- **Human gate, env vars:** the demo button depends on existing `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD`; no new vars. Auth code and `vercel.json` untouched.
- Derived net worth can be wrong or flat for users with investments, loans, or short history; mitigated by the "Estimated" label and the empty-history state.
- Several Overview cards fetching in parallel add requests; each handles its own loading and error so one failure does not blank the page.
- Existing tests for Landing, LandingPreview, LandingNarrativeStack, InsightTrendChart, and DashboardOverview will need rewriting; the README still says "Personal finance, decoded by AI" and lists React 18; copy there should be aligned in a separate docs change.
- Honesty copy must stay accurate: Plaid sandbox, fake money, AI summaries are not advice.

## Open questions
Open questions for the human, prioritized, with a recommended answer for each:
1. **Net worth history source (human gate).** Derive from transactions (A), add a snapshot table via migration (B), or both (C)? Recommended: A now, labeled "Estimated", with B as a separate follow-up spec once you are happy with the look.
2. **Hero headline.** A "Your home base for personal finance.", B "Personal finance, made simple.", or C "All your money. One calm place."? Recommended: A, since it names the product category and your own phrase.
3. **Primary CTA.** Lead with "Try the demo" (no signup) and make "Create an account" secondary? Recommended: yes; it lowers friction and matches the sandbox story.
4. **Tech stack and engineer links.** Remove the tech-stack section from the main page and keep only the footer links? Recommended: yes, one footer line plus "View source" and "Talk to the engineer"; add a separate `/about` page later if you want the engineering story.
5. **Net worth derivation location.** Frontend util (no backend change) or a new `GET /api/networth` route (cleaner, testable in Go, needs `openapi.yaml` and README updates)? Recommended: frontend util for v1; move server-side when snapshots arrive.
