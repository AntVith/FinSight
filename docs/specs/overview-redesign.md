# Spec: Overview redesign

- Slug: overview-redesign
- Status: draft (revision 2: mint accent, restored Update data button, account menu)
- Mockups (open in a browser): `docs/specs/mockups/overview-redesign/` : `overview.html` (1280), `overview-mobile.html` (390), `overview-empty.html`, `overview-loading.html`, `overview-over-budget.html` (also shows the status palette), `chrome-states.html` (Update data states, account menu closed and open, future slots). Index: `docs/specs/mockups/README.md`.
- Supersedes the Overview half of `docs/specs/landing-overview-redesign.md`. Landing is `docs/specs/landing-redesign.md`.

## Problem
The Overview has no net worth view and no budgets, though budgets now exist (`DashboardBudgets.tsx`, `GET /api/budgets`). The "Spending by month" chart (`InsightTrendChart`) is a grouped bar chart with five saturated colors per month, an oversized legend, empty months, and an inconsistent "Dec (month to date)" tick. Insights sit in a sticky side column away from the numbers they explain. The header shows a raw email next to a "Sign out" button, which is noisy and leaves no room to grow.

## Goal
One screen answers: how much am I worth, am I on track this month, and what changed. Same clean quality bar as the landing: large numbers, restrained color, generous space. The top of every dashboard page is tidy: a quiet account menu, section tabs, and the Update data control.

## Audience
Signed-in users, including a first-time user with no linked account.

## Design principles
1. Numbers first: 32px KPI values, a 48px net worth value.
2. One accent, mint (tokens below). Mint means brand and progress, never "good". Status colors are separate and always paired with a text label.
3. One series, one idea per chart; no legends with more than three entries.
4. Every card has designed loading, empty, and error states.
5. Cards are white, 20px radius, on a light gray page; no heavy borders.

## Design tokens: mint accent
Mint is a light color, so the rule is: mint is a fill with dark ink on top, never a fill with white text. For mint used as text or thin marks on white, use the darker tokens. Ratios are WCAG 2.x contrast computed from the hex values.

| Token | Hex | Used for |
| --- | --- | --- |
| `accent` | `#34D8A4` | Fills that carry dark text: primary buttons, active tab pill, active range segment, Update data button, avatar circle, logo tile. Text and lines on dark surfaces. |
| `on-accent` | `#0B1F1A` | Text and icons on top of `accent`. |
| `accent-strong` | `#10A57C` | Marks that must be seen on white: chart line, current-month bar, progress bar fill, focus ring. |
| `accent-soft` | `#DDF8EE` | Washes: read-only note, busy button background, selected rows. |
| `accent-tint` | `#A9E9D1` | Past-month bars, "Everything else" bar. |
| `accent-ink` | `#0B7A5C` | Text and links on white or light gray: "Manage budgets", eyebrows, current month tick, small arrows. |

Contrast checks:
| Pair | Ratio | Result |
| --- | --- | --- |
| `on-accent` on `accent` | 9.4 to 1 | Passes AA and AAA |
| White on `accent` | 1.8 to 1 | Fails. White text on mint is never used |
| `accent-ink` on white | 5.3 to 1 | Passes AA for body text |
| `accent-ink` on page gray `#F5F5F7` | 4.9 to 1 | Passes AA |
| `accent-ink` on `accent-soft` | 4.7 to 1 | Passes AA |
| `accent-strong` on white | 3.1 to 1 | Passes the 3 to 1 mark for graphics and focus rings |
| `accent` on dark page `#0B0E1A` | 10.5 to 1 | Passes. On pure black, 11.5 to 1 |
| `accent-tint` on white | 1.4 to 1 | Decorative only. Every past bar has a printed value and a tooltip, so meaning never depends on the tint |

Dark mode: buttons and pills stay `accent` with `on-accent` text (same 9.4 to 1). Chart line, current bar, links, and focus ring use `accent` itself. Past bars use `accent` at about 30 percent opacity. Washes use `accent` at 12 percent.

Single place to change: the app's Tailwind brand tokens in `frontend/src/index.css` (`@theme`, `--color-brand-50` to `--color-brand-950`, currently indigo). Suggested mapping: 300 = `accent-tint`, 400 = `accent`, 600 = `accent-strong`, 700 = `accent-ink`, 950 = `on-accent`, other steps interpolated. Components must reference `brand-*` utilities, not raw hex, so a later palette change is one edit. Changing the tokens recolors every page, so implementation must also audit existing `text-white` on `bg-brand-*` fills (Navbar, Dashboard header, auth pages) and the `to-purple-*` gradients, because white on mint fails.

## Status palette (resolves the mint and green collision)
Green is no longer used anywhere. Budget status uses neutral, amber, and red, plus a text label in every case.

| Meaning | Chip | Bar | Contrast |
| --- | --- | --- | --- |
| On track | Neutral gray chip, `#3A3A3C` on `#F0F0F3` | `accent-strong` mint (progress, not praise) | Text 10.0 to 1 |
| On pace to go over | Amber chip, `#92400E` on `#FEF3C7` | `#D97706` | Text 6.4 to 1; bar on white 3.2 to 1 |
| Over by $N | Red chip, `#B91C1C` on `#FEE2E2`, plus a soft red row tint | `#DC2626` | Text 5.3 to 1; bar on white 4.8 to 1 |
| Positive change (deltas) | Ink text with a small `accent-ink` up arrow, no green | n/a | Ink on white 16 to 1 |
| Negative change | Ink text with a gray down arrow, not red, so red keeps one meaning: over a limit | n/a | n/a |
| Insight dots | Amber needs attention, gray steady, `accent-strong` new or informational | n/a | Decorative; text carries meaning |

See the design note panel at the bottom of `overview-over-budget.html`.

## Layout (top to bottom)
Top of every dashboard page (see "Dashboard chrome" below):
- **Top bar**: logo, Dashboard and Connect bank links, account menu button, theme toggle.
- **Sub-header row**: Overview, Transactions, Accounts, Budgets tabs on the left (active tab is a mint pill with `on-accent` text); on the right, "Updated 9:41 AM" and the Update data button.

Page body:
1. **Header**: "Overview" title only. The "Updated" time moves into the sub-header row and the "Sandbox data" suffix is dropped.
2. **KPI strip** (4): Cash, Spent this month (with "on pace" projection), Left in budgets (with days left), Credit owed. Replaces or restyles `FinancialSummary`. "Left in budgets" turns red with "N categories over" when over.
3. **Net worth** (full width): large value, delta over the range, "Estimated" pill, 3M / 6M / 1Y segmented control (active segment is mint), one `accent-strong` line with soft fill and an end-point marker, one-line caveat.
4. **Budgets** and **Spending by month** side by side (stacked below 1024px).
   - Budgets: total used of total limit with a month-elapsed marker on each bar; up to four lines sorted over, warning, ok then by percent used; status chip text per the palette; spent / limit; projected month end on warning lines; "Manage budgets" link; "Not in a budget" total from `unbudgeted_spent`. Over lines get a soft red tint. Empty: "Set a monthly limit to see how you are pacing." with a button to Budgets.
   - Spending by month: see below.
5. **Insights** (full width): one summary sentence, up to three flagged items with a dot and bold lead phrase, advice disclaimer.
6. Below, unchanged for now: category donut, top merchants, money flow, insight history. The old insight trend card is replaced by item 4.

Over-budget state (see `overview-over-budget.html`): when any budget is over, a quiet banner under the KPIs reads "2 budgets are over." with the names and "Review budgets". Hidden when none are over.

## Dashboard chrome (all dashboard pages)

### Update data button (preserved)
Today the Update data button lives in `frontend/src/views/Dashboard.tsx`, right-aligned in the page header block that sits under the section tabs, and the human likes that placement. The first Overview mockup dropped it by mistake. It is restored here, in the sub-header row that holds the Overview, Transactions, Accounts, and Budgets tabs, right-aligned, on desktop and mobile. Behavior is unchanged from `handleUpdateData` and `useSyncRateLimit`:

| State | Condition today | Appearance |
| --- | --- | --- |
| Idle | `canSync` true and no sync running | Mint pill, refresh icon, "Update data"; text "Updated 9:41 AM" to its left (from `lastSyncedAt`; "Not updated yet" when null) |
| Busy | `transactionSyncBusy` or `insightsRefreshBusy` (sync, then insight polling up to 120 s) | Disabled, `accent-soft` background, spinner and "Updating…" |
| Cooling down | `canSync` false (one hour after the last sync, stored by `useSyncRateLimit`) | Disabled, neutral gray, "Next update in 42m 10s" (mobile: "Next in 42m 10s"), counts down each second, returns to idle at zero |

Rules:
- Click calls the existing `handleUpdateData`: sync, record the sync time, reload the ledger, then poll for the new insight. Error handling is unchanged: the dismissible error banner below the sub-header shows "Sync cooldown is active. You can refresh about once per hour." on 429 and "Update failed, try reconnecting via Connect bank." otherwise.
- Copy changes from today, both cosmetic: "Next refresh window 42m 10s" becomes "Next update in 42m 10s"; the rotating marquee phrases inside the old large button give way to a static "Updating…" (the phrases can stay in a visually hidden `role="status"` region). The helper line "You can refresh about once per hour." moves to the button tooltip.
- With no linked account the button is disabled and the time reads "Not updated yet" (see `overview-empty.html`). Engineering to confirm; if sync can run with no account, keep it enabled.
- Engineering note: `App.tsx` renders `DashboardSubNav` outside `Dashboard.tsx`, which owns the sync state. Pick the smallest change that keeps state in `useState` and `useContext` (for example render the sub-nav from `Dashboard.tsx`, or pass the button as children of `DashboardSubNav`). The `localStorage` cooldown key in `useSyncRateLimit` is existing behavior and not part of this work.
- On mobile with a bottom tab bar, the sub-header row holds only the time and the button. If the bottom bar is declined, tabs scroll in that row and the button becomes a 36px icon button named "Update data".

### Account menu
Today `frontend/src/components/Navbar/Navbar.tsx` shows, inline in the application variant, a pill with initials computed from the email, the raw email (truncated), and a text "Sign out" button. Replace all three with one round 36px mint button holding a generic user glyph (recommended over initials: no two-letter noise from email prefixes, nothing identifying on a screen share, and a profile name can replace the glyph later). The button opens a dropdown:
- Muted label at the top: the email (truncated with ellipsis, full address in a tooltip).
- Divider, then one item: "Log out".
- Mobile: same menu, 264px wide, 44px items, anchored right.
- Extensible: the menu is a list; Profile, Settings, Connected banks, and Theme have reserved positions shown only in the annotation section of `chrome-states.html`. Do not render items whose destination does not exist.
- The theme toggle button stays as is until a Theme item exists.

Behavior and accessibility:
- Button: `aria-haspopup="menu"`, `aria-expanded` true or false, `aria-controls`, accessible name "Account menu". Menu: `role="menu"`; "Log out" is `role="menuitem"`; the email label is not focusable.
- Opens on click, Enter, or Space; focus moves to the first item. Closes on Escape (focus returns to the button), on outside click, on Tab, and after choosing an item. Arrow Up and Down, Home, and End move between items.
- "Log out" must call the existing logout handler that the Navbar already receives (`onTerminateSessionClicked`). The menu is presentation only.
- Out of scope and a human gate: any change to `AuthContext`, `frontend/src/auth`, token storage, or the logout flow itself. If the menu cannot be built without touching them, stop and ask.
- Wording is "Log out" everywhere in the menu. The landing page nav keeps "Sign in" for signed-out visitors.

## Spending by month redesign
- One bar per month, total settled spend, single mint family: `accent-tint` for past months, solid `accent-strong` for the current month. No per-category colors, no `Legend`; a three-item inline key (Past months, December so far, On pace).
- Current month: solid bar for spend so far plus a dashed outline to the projected month end (`spent / days_elapsed * days_in_month`, same formula as budgets) labeled "on pace $3.6k" in `accent-ink`.
- X ticks are plain month names; the current month is bold `accent-ink`.
- Leading months with zero spend are dropped (keep at least 3). Interior zero months show a flat baseline and "$0".
- Compact value labels above bars ($3.1k); tooltip has exact dollars.
- Drill-in: clicking or pressing Enter or Space on a bar selects the month (default: current). Below, top 4 categories as horizontal bars plus "Everything else", from `GET /api/insights/trends` (`months[].categories`).
- Stays on Recharts (`BarChart`, one `Bar`, `Cell`, `ReferenceLine` or custom label); no new dependency.
- Keep existing loading, error, and empty copy and the settled-only note.

## States (mockups)
- Empty, no account: headline "Connect an account to see your money here." with a primary button and a "look around with the demo" line; muted zero KPIs; ghost net worth and budgets cards; Update data disabled.
- Loading: skeleton shapes matching every card, `role="status"`, shimmer disabled under reduced motion; Update data disabled.
- Error: per-card message with `role="alert"` and a retry; other cards still render.
- Mobile 390: single column, 2x2 KPIs, range control full width, drill-in list below the chart.

## Data needs
| Need | Source | Status |
| --- | --- | --- |
| Budgets, spent, projected, status, unbudgeted | `GET /api/budgets?month=` | Exists |
| Monthly totals and category split | `GET /api/insights/trends?months=` | Exists (last month is month to date) |
| Balances per account | `GET /api/accounts` | Exists |
| Insight summary and flags | `GET /api/insights` | Exists |
| Net worth history | none | Does not exist |

### Net worth history
Migrations 001 to 005 hold no balance history; `finsight.accounts` keeps only the current `balance_current`. Options:
- **A (recommended v1): derive from transactions.** Start from today's assets minus liabilities (depository and investment minus credit and loan) and walk back month by month reversing each transaction on its account. No migration. A frontend util beside `spendingFromTransactions`, or a server route needing an `openapi.yaml` update. Labeled "Estimated"; inaccurate for investments and loan interest; only reaches back to the earliest synced transaction. Engineering must confirm transactions carry an account reference and the sign convention.
- **B: snapshot table** `finsight.balance_snapshots`, written on each sync, with `seeddemo` backfill. Accurate going forward; empty on day one. **DB migration, human gate.**
- **C:** A now, B later.
Criteria below assume A.

## Scope
- `DashboardOverview.tsx`, new Net worth and Budgets cards, restyled KPI strip, full-width Insights, new `InsightTrendChart` visuals, per-card states, tests.
- Dashboard chrome: `DashboardSubNav` (mint pill tabs plus the Update data slot), the Update data button moved out of the page header in `Dashboard.tsx` (logic unchanged), a new account menu component under `src/components/AccountMenu/`, and the matching edit in `Navbar.tsx` (replace the initials pill, email, and Sign out with the menu).
- Brand tokens in `frontend/src/index.css` to mint, plus the white-on-brand audit described above.
- Shared types only in `src/types/index.ts`; HTTP only via `src/api/client.ts`; Tailwind and Recharts only.

## Non-goals
- No migration, route, or dependency unless the human picks B or a server-side A.
- No changes to auth, `AuthContext`, token handling, Plaid Link, or deploy config.
- No change to sync logic, the rate limit, or the cooldown storage.
- No redesign of Transactions, Accounts, Budgets pages (see extras), beyond inheriting the new chrome and tokens.

## Acceptance criteria
1. Given a signed-in user with data, when Overview renders, then DOM order is top bar, sub-header row, header, KPI strip, Net worth, Budgets and Spending by month (side by side at 1024px and wider), Insights.
2. Given budgets, then the Budgets card shows total used and limit, a month-elapsed marker, at most 4 lines sorted over, warning, ok, each with a text status, projected month end on warning lines, and `unbudgeted_spent`.
3. Given zero budgets, then the empty state with a link to Budgets shows; given a 500, then a `role="alert"` message shows and the rest still renders.
4. Given any budget is over, then the banner and red "Left in budgets" KPI show; given none, neither shows.
5. Given accounts and transactions, then net worth equals assets minus liabilities from `balance_current`, the delta equals current minus the first point of the range, and the card says "Estimated". Unit tests cover the util (depository only, depository plus credit, no transactions).
6. Given fewer than 2 months of history, then the card shows the value and "Not enough history yet" instead of a line.
7. Given the range control, then 3M, 6M, 1Y change the plotted points and are keyboard operable.
8. Given trends data, then Spending by month has one series, pale past bars, a solid current bar with a dashed projection, plain month ticks, and no Recharts `Legend`.
9. Given leading zero months, then they are omitted, keeping at least 3 months when available.
10. Given a bar is clicked or focused and Enter or Space pressed, then the category list updates to that month, shows top 4 plus "Everything else" summing to the month total, and the current month is default.
11. Given no linked account, then the empty hero with a Connect button shows; given loading, the skeleton shows with `role="status"`.
12. Given 390 wide, then there is no horizontal scroll and layout matches the mobile mockup.
13. Given dark mode, then all cards stay readable (screenshots attached).
14. Given the repo, when `cd frontend && npx tsc -b && npm run lint && npm run build` and tests run, then all pass with no `package.json` changes, no `fetch`, `axios.create`, `any`, or `localStorage` added by this work.
15. Given any dashboard page at 1280 and 390 wide, then an "Update data" button is present in the sub-header row, right-aligned (on desktop in the same row as the section tabs), and it is not in the page header block.
16. Given the Update data button, then it shows idle with "Updated <time>", busy ("Updating…" with a spinner, disabled) while a sync or insight refresh runs, and cooling down (disabled, "Next update in <time>") when `canSync` is false; clicking when idle calls the existing `handleUpdateData` once; existing Dashboard sync tests still pass or are updated only for the changed copy.
17. Given the dashboard top bar, then no raw email appears in the header; a round "Account menu" button shows instead.
18. Given the account menu button, when it is clicked or activated with Enter or Space, then a menu opens with the email as a muted label and a single "Log out" item, `aria-expanded` is `true`, and focus is on "Log out".
19. Given the menu is open, when Escape is pressed, then it closes and focus returns to the button; when the page outside the menu is clicked, then it closes.
20. Given the menu is open, then Arrow keys, Home, and End move between items, Tab closes it, and the button has `aria-haspopup="menu"`.
21. Given "Log out" is chosen, then the existing logout handler runs exactly once and the diff shows no change under `src/auth` or `AuthContext`.
22. Given the menu, then it lists only items that work today (no Profile, Settings, Connected banks, or Theme).
23. Given the brand tokens, then the primary actions, active tab pill, active range segment, Update data button, and avatar use mint with `on-accent` text, no `bg-brand-*` fill has white text, and links use `accent-ink`.
24. Given budget status, then On track is a neutral chip, warnings are amber, over is red, positive deltas use no green, and every status has a text label; no green classes remain on the Overview.
25. Given a contrast check (axe or manual), then body text, chips, links, and the focus ring meet the ratios in the token table.

## How to verify visually
Agents run the real frontend with Playwright and mocked `/api` responses (sandbox fixtures) and attach screenshots. Do not design the harness here; capture:
- Fixtures: normal; no accounts (empty); budgets empty; one budget over; two over; trends with leading zero months; trends with zero interior month; fewer than 2 months of history; slow response (skeleton); 500 on each of budgets, trends, accounts, insights separately; a sync that returns 429.
- Viewports: 1280x800, 1024x768, 390x844; light and dark.
- Interactions: each range (3M, 6M, 1Y); select a different month bar by click and by keyboard; hover tooltip on one bar; open the account menu by click and by keyboard, press Escape, confirm focus; click Log out; click Update data and capture idle, busy, and cooling down (mock the clock for the countdown).
- Checks: no horizontal overflow, no console errors, no unmocked request.

## Risks
- Human gates: net worth snapshots (migration) under B or C; none under A. No new dependency or env var. Auth: the account menu must only call the existing logout handler; any change to `AuthContext`, `src/auth`, or token handling is a human gate and out of scope.
- Mint tokens recolor the whole app; pages not in this redesign inherit them, so the white-on-brand audit is required work, not optional polish.
- Mint on white is low contrast by nature; the token table keeps text and graphics on the darker tokens. A reviewer who sees raw `accent` used as text on white should reject it.
- Derived net worth can be wrong or flat with investments, loans, or short history; mitigated by the "Estimated" label, caveat line, and empty-history state.
- More parallel requests on one page; each card handles its own loading and error.
- Existing tests for Overview, Navbar, and the trend chart need rewriting.

## Open questions for the human
1. Net worth source (gate): A derive (recommended, labeled Estimated), B snapshots via migration, or C both? Recommended: A now, B as its own spec later.
2. Net worth derivation location: frontend util (recommended v1) or a `GET /api/networth` route?
3. Show the over-budget banner? Recommended: yes, only when something is over.
4. Keep the lower sections (donut, merchants, money flow, history) as is for now, or fold them into a "Details" tab? Recommended: as is.
5. Drop the "Sandbox data" suffix in the header? Recommended: yes, matching the landing.
6. Update data placement: confirm the sub-header row. Today the button sits in the page header block directly under the tabs, not inside the tab row, so the new placement is a small move, not just a restore. Recommended: the tab row, as mocked.
7. Avatar: generic user glyph (recommended) or initials?
8. Static "Updating…" instead of the rotating phrases inside the button: acceptable? Recommended: yes.

## Recommended extras
Each can be accepted or dropped on its own.
- **Mobile bottom tab bar** replacing the top nav links below 640px (shown in `overview-mobile.html`). Rationale: reachability and an app-like feel.
- **Transactions polish**: sticky search, category chips, grouped by day with day totals. Rationale: the landing promises search; the page should feel as good as the promise.
- **Accounts cards**: institution header, balance in large type, sync status. Rationale: consistent with Overview scale.
- **Budgets page progress rings and quick-add** ("Add budget" from a category in Overview). Rationale: shortens the path from insight to action.
- **Connect page**: step-by-step first run (Connect, Sync, Set a budget) with progress. Rationale: gets new users to a populated Overview.
- **Notifications for over-budget** (roadmap, not built; not advertised). Rationale: natural next feature after the banner.
- **Account menu growth**: Profile, Settings, Connected banks, Theme as each destination ships. Rationale: the menu is the home for everything account-level.
