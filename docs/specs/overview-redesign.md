# Spec: Overview redesign

- Slug: overview-redesign
- Status: draft (revision 3: ten accent colors, check-in line at the top)
- Mockups (open in a browser): `docs/specs/mockups/overview-redesign/` : `overview.html` (1280), `overview-mobile.html` (390), `overview-empty.html`, `overview-loading.html`, `overview-over-budget.html` (also shows the status palette), `overview-checkin-states.html` (the check-in line: collapsed, expanded, first visit, loading, failure, mobile), `chrome-states.html` (Update data states, account menu, future slots). Colors: `docs/specs/mockups/colors/colors.html`. Index: `docs/specs/mockups/README.md`.
- Supersedes the Overview half of `docs/specs/landing-overview-redesign.md`. Landing is `docs/specs/landing-redesign.md`.

## Problem
The Overview has no net worth view and no budgets, though budgets now exist (`DashboardBudgets.tsx`, `GET /api/budgets`). The "Spending by month" chart (`InsightTrendChart`) is a grouped bar chart with five saturated colors per month, an oversized legend, empty months, and an inconsistent "Dec (month to date)" tick. Insights sit in a sticky side column away from the numbers they explain, and nothing tells a returning user what changed since they last looked. The header shows a raw email next to a "Sign out" button, which is noisy and leaves no room to grow.

## Goal
One screen answers: what changed since I last checked in, how much am I worth, am I on track this month. Same clean quality bar as the landing: large numbers, restrained color, generous space. The top of every dashboard page is tidy: a quiet account menu, section tabs, and the Update data control.

## Audience
Signed-in users, including a first-time user with no linked account and a returning user who last visited days ago.

## Design principles
1. A one-line check-in first, then numbers: 32px KPI values, a 48px net worth value.
2. One accent color (chosen from the ten below). The accent means brand and progress, never "good". Status colors are separate and always paired with a text label.
3. One series, one idea per chart; no legends with more than three entries.
4. Every card has designed loading, empty, and error states.
5. Cards are white, 20px radius, on a light gray page; no heavy borders.

## Accent color: ten directions
The human rejected mint and the earlier blue. Ten genuinely different directions are compared live in `docs/specs/mockups/colors/colors.html` (one card per color: hero headline with both buttons, a KPI tile, budget bars with one over-budget row, the net worth line, the spending bars with the dashed on-pace bar, active tab pill, Update data button, account avatar, a black closing strip, a swatch row). All cards share one stylesheet and differ only in eight custom properties.

### Token set (the same eight tokens for every color)
| Token | Role |
| --- | --- |
| `accent` | Fill for primary buttons, active tab pill, active range segment, Update data button, avatar, logo tile |
| `on-accent` | Text and icons on `accent` (white for dark fills, near-black `#0B0E1A` for light fills) |
| `accent-strong` | Lines and marks that must be seen on white: chart line, current-month bar, progress fill, focus ring (3 to 1 or better) |
| `accent-soft` | Washes: read-only note, busy button background, selected rows |
| `accent-tint` | Past-month bars, "Everything else" bar (decorative; values are printed) |
| `accent-ink` | Text and links on white or gray: "Manage budgets", eyebrows, "Since Dec 11" label, small arrows (4.5 to 1 or better) |
| `accent-dark` | Primary button fill and link text on black or dark surfaces, including the landing closing section and dark mode |
| `on-accent-dark` | Text on `accent-dark` |

### The ten options
| # | Name | Mood and who it suits | accent / on-accent | strong | ink | soft | tint | accent-dark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Deep indigo | Focused, trustworthy; a classic finance feel, closest to the current app | `#4F46E5` / `#FFFFFF` | `#4F46E5` | `#4338CA` | `#EEF0FF` | `#C7CBFA` | `#A5A8FF` |
| 2 | Ultraviolet | Modern, confident, a little premium; a distinctive product, not a bank | `#7C3AED` / `#FFFFFF` | `#7C3AED` | `#6D28D9` | `#F3EEFF` | `#D9C9FB` | `#C4A8FF` |
| 3 | Coral | Warm, friendly, energetic; lifestyle-led audiences | `#FF6B57` / `#0B0E1A` | `#F0553F` | `#BB3624` | `#FFEDE9` | `#FFC2B8` | `#FF6B57` |
| 4 | Amber gold | Optimistic, wealth, warmth; premium savings positioning | `#F5B301` / `#0B0E1A` | `#B77900` | `#8A5A00` | `#FFF6DB` | `#FBDE8A` | `#F5B301` |
| 5 | Lagoon teal | Calm, fresh, clear; a deeper cyan cousin of mint | `#0B7285` / `#FFFFFF` | `#0B7285` | `#0B7285` | `#E1F4F8` | `#A9DCE6` | `#5CD0E6` |
| 6 | Rose | Bold, expressive, personal | `#D6246E` / `#FFFFFF` | `#D6246E` | `#BE185D` | `#FFEAF3` | `#F9B9D3` | `#FF7AB2` |
| 7 | Forest | Grounded, steady, growth; the classic money color | `#1F6F4A` / `#FFFFFF` | `#1F6F4A` | `#1F6F4A` | `#E6F4EC` | `#A8D5BA` | `#6FD39B` |
| 8 | Graphite and spark | Restrained and editorial; color appears only on data | `#1D1D1F` / `#FFFFFF` | `#D9480F` (the spark) | `#1D1D1F` | `#F2F2F4` | `#C9C9CE` | `#FFFFFF` (on-accent-dark `#1D1D1F`) |
| 9 | Cobalt | Electric, techy, assertive; vivid blue | `#0A4DFF` / `#FFFFFF` | `#0A4DFF` | `#0A4DFF` | `#E8EFFF` | `#B3C7FF` | `#6E96FF` |
| 10 | Plum | Deep, editorial, mature; a quiet upscale feel | `#7A2E65` / `#FFFFFF` | `#9B3F85` | `#7A2E65` | `#F8ECF4` | `#DDB3D1` | `#E7A0D2` |

Unless noted, `on-accent-dark` is `#0B0E1A`.

### Contrast, computed
WCAG 2.x contrast from the hex values (relative luminance with the sRGB transfer function), rounded to one decimal. This session had no shell, so the figures were worked by hand from the formula; `colors.html` recomputes every ratio in the browser, and where the two differ by 0.1 the page is authoritative. Page gray is `#F5F5F7`, dark page is `#0B0E1A`. Targets: text 4.5 to 1, graphics and focus rings 3 to 1.
| # | on-accent on accent | ink on white | ink on gray | ink on soft | strong on white | accent-dark on dark page |
| --- | --- | --- | --- | --- | --- | --- |
| 1 Deep indigo | 6.3 | 7.9 | 7.3 | 7.0 | 6.3 | 8.8 |
| 2 Ultraviolet | 5.7 | 7.1 | 6.5 | 6.3 | 5.7 | 9.5 |
| 3 Coral | 6.9 | 5.7 | 5.3 | 5.1 | 3.5 | 6.9 |
| 4 Amber gold | 10.4 | 5.9 | 5.4 | 5.5 | 3.7 | 10.4 |
| 5 Lagoon teal | 5.6 | 5.6 | 5.1 | 4.9 | 5.6 | 10.6 |
| 6 Rose | 4.8 | 6.0 | 5.5 | 5.3 | 4.8 | 8.0 |
| 7 Forest | 6.1 | 6.1 | 5.6 | 5.4 | 6.1 | 10.5 |
| 8 Graphite and spark | 16.8 | 16.8 | 15.5 | 15.1 | 4.3 | 19.2 |
| 9 Cobalt | 6.0 | 6.0 | 5.5 | 5.2 | 6.0 | 6.8 |
| 10 Plum | 8.7 | 8.7 | 8.0 | 7.6 | 6.1 | 9.5 |

All ten pass every target. On pure black, accent-dark ratios are higher still. `accent-tint` is decorative (about 1.2 to 1.7 on white); every past bar carries a printed value and a tooltip, so meaning never depends on it.

### How each coexists with the status palette
Status stays fixed: neutral chip for on track, amber (`#92400E` on `#FEF3C7`, bar `#D97706`) for pace warnings, red (`#B91C1C` on `#FEE2E2`, bar `#DC2626`) for over budget. Progress bars on healthy rows use `accent-strong`, so any accent near amber or red muddies the meaning of the bars.
| # | Line hue vs amber (32 deg) and red (0 deg) | Verdict |
| --- | --- | --- |
| 1 Deep indigo | far from both | Clean. Nearest to the plain blue the human passed on |
| 2 Ultraviolet | far from both | Clean |
| 3 Coral | 7 deg from red | Collides with red. Coral bars and links read as "over"; not recommended |
| 4 Amber gold | 8 deg from amber | Collides with amber. The gold wash matches the pace chip; not recommended |
| 5 Lagoon teal | far from both | Clean. Closest in family to the rejected mint |
| 6 Rose | 25 deg from red | Near red. Rose bars next to red over-budget bars invite confusion |
| 7 Forest | far from both | Low risk. Green implies "good", so on-track bars may be over-read as praise |
| 8 Graphite and spark | 15 deg from amber, 17 from red | Spark collides. Only works if budget bars stay graphite and the spark is limited to the net worth line, current bar, and focus ring |
| 9 Cobalt | far from both | Clean, but it is a blue |
| 10 Plum | 46 deg from red | Low risk. Dark fills make buttons heavy |

### Ranked top 3 and recommendation
1. **Ultraviolet.** Clearly neither mint nor plain blue; white text passes on the fill (5.7 to 1); no overlap with amber or red; glows on the black closing section; reads modern and a little premium without shouting. Recommended.
2. **Lagoon teal.** The cool option: calm, clear, no collisions, and ink equals fill, so the system stays simple. Risk: nearest to the rejected mint family, so confirm on screen.
3. **Plum.** The editorial option: 8.7 to 1 on its own fill, mature next to black and white layouts, clear of red. Risk: heavy buttons, and it sits in the same family as Ultraviolet, so choose one of the two.

Honorable mention: Graphite and spark is the closest to the restraint of apple.com but only works with the bar rule above. The mockups are set to Ultraviolet in one `:root` block per file (`?accent=violet|lagoon|plum` previews the three on `landing.html` and `overview.html`; `docs/specs/mockups/colors/landing-<name>.html` and `overview-<name>.html` open them directly).

### Implementation
Single place to change: the Tailwind brand tokens in `frontend/src/index.css` (`@theme`, `--color-brand-*`, currently indigo). Map the eight tokens onto brand steps (for example 100 = soft, 300 = tint, 500 = accent, 600 = strong, 700 = ink, plus two entries for the dark pair); engineering chooses names. Components must reference `brand-*` utilities, not raw hex, so the later swap is one edit. Changing the tokens recolors every page, so implementation must audit existing `text-white` on `bg-brand-*` fills (Navbar, Dashboard header, auth pages) and any `to-purple-*` gradients: with a light-fill color white text fails, and with a dark fill near-black text fails. Dark mode: buttons keep `accent` or switch to `accent-dark`; chart lines, links, and focus ring use `accent-dark`; past bars use `accent-dark` at about 30 percent opacity; washes use `accent-dark` at 12 percent.

## Status palette
Green is not used anywhere. Budget status uses neutral, amber, and red, plus a text label in every case.
| Meaning | Chip | Bar | Contrast |
| --- | --- | --- | --- |
| On track | Neutral gray chip, `#3A3A3C` on `#F0F0F3` | `accent-strong` (progress, not praise) | Text 10.0 to 1 |
| On pace to go over | Amber chip, `#92400E` on `#FEF3C7` | `#D97706` | Text 6.4 to 1; bar on white 3.2 to 1 |
| Over by $N | Red chip, `#B91C1C` on `#FEE2E2`, plus a soft red row tint | `#DC2626` | Text 5.3 to 1; bar on white 4.8 to 1 |
| Positive change (deltas) | Ink text with a small `accent-ink` up arrow, no green | n/a | Ink on white 16 to 1 |
| Negative change | Plain ink text ("down $180") with a gray down arrow, not red, so red keeps one meaning: over a limit | n/a | n/a |
| Insight dots | Amber needs attention, gray steady, `accent-strong` new or informational | n/a | Decorative; text carries meaning |

See the design note panel at the bottom of `overview-over-budget.html`.

## Layout (top to bottom)
Top of every dashboard page (see "Dashboard chrome" below):
- **Top bar**: logo, Dashboard and Connect bank links, account menu button, theme toggle.
- **Sub-header row**: Overview, Transactions, Accounts, Budgets tabs on the left (active tab is an accent pill with `on-accent` text); on the right, "Updated 9:41 AM" and the Update data button.

Page body:
1. **Header**: "Overview" title only.
2. **Check-in line** (new, see below): one sentence since the last visit, above the KPI tiles.
3. **KPI strip** (4): Cash, Spent this month (with "on pace" projection), Left in budgets (with days left), Credit owed. "Left in budgets" turns red with "N categories over" when over.
4. **Net worth** (full width): large value, delta over the range, "Estimated" pill, 3M / 6M / 1Y segmented control, one `accent-strong` line with soft fill and an end-point marker, one-line caveat.
5. **Budgets** and **Spending by month** side by side (stacked below 1024px). Budgets: total used of total limit with a month-elapsed marker on each bar; up to four lines sorted over, warning, ok then by percent used; status chip text per the palette; spent / limit; projected month end on warning lines; "Manage budgets" link; "Not in a budget" total from `unbudgeted_spent`. Over lines get a soft red tint. Empty: "Set a monthly limit to see how you are pacing." with a button to Budgets. Spending by month: see below.
6. **Insights** (full width, anchor `#insights`): one summary sentence, up to three flagged items with a dot and bold lead phrase, advice disclaimer. This longer card stays here; the check-in line at the top is the short version.
7. Below, unchanged for now: category donut, top merchants, money flow, insight history.

Over-budget state (`overview-over-budget.html`): when any budget is over, a quiet banner under the KPIs reads "2 budgets are over." with the names and "Review budgets". Hidden when none are over. The check-in line also says "2 budgets are over" in that case; the banner is the call to action, the line is the summary.

## Check-in line
A single card above the KPI tiles: a pill label "Since Dec 11", one sentence, and a "Details" chevron button that expands three short columns (Spending, Budgets, Net worth) and a link to the Insights card. Example: "You spent $412, dining out is on pace to pass its limit, and net worth is up $1,240." All states are in `overview-checkin-states.html`.

Sentence rules (a fixed template, at most three clauses, in this order; a clause is dropped when its data is missing):
1. Spending: "You spent $X" (settled outflows since the baseline; "You have no new spending" when zero).
2. Budgets: the worst status wins. Any over: "N budgets are over" (or "Entertainment is over its limit" for one). Else any warning: "dining out is on pace to pass its limit". Else, with budgets set: "your budgets are on track". No budgets: omit.
3. Net worth: "net worth is up $X" or "net worth is down $X" (plain ink, never red). Omit when history is too short to compare.
4. Join with commas and a final "and". Whole dollars; no cents.

States:
- **Default**: label "Since Dec 11" (the baseline date, short month and day; "Since yesterday" and "Since Monday" are optional polish).
- **First visit or no stored baseline**: label "Today", sentence "Here is where you stand today: $2,846 spent this month, 1 budget is over, and net worth is $48,210." Never says "since" without a date.
- **Loading**: same-height skeleton, `role="status"`, shimmer off under reduced motion. It waits only on data the page already loads (budgets, accounts, transactions), never on insight generation.
- **Failure**: "We could not load your check-in." with "Try again", `role="alert"`; other cards still render. If at least one clause can be built, show those clauses instead of the error.
- **No linked account**: hidden (the empty-state hero shows instead).
- **Update data**: clicking it refreshes the data and recomputes the sentence against the same baseline. It does not move the baseline.

### Data decisions for the check-in line
These need the human. Recommendations are marked.

**(a) Where the last visit is stored**
| Option | How | Pros | Cons |
| --- | --- | --- | --- |
| A. Browser `localStorage` (recommended for v1) | Two timestamps under a per-user key, for example `finsight.visit.<userId>`; no tokens, no PII | No backend change, no migration, ships now | Per device and per browser; cleared with site data; a new device looks like a first visit |
| B. Server side on the user record | New column such as `finsight.users.last_seen_at`, a small route to read and bump it, `openapi.yaml` update | Cross-device, survives cleared storage | DB migration (human gate), new protected route, touches the users table |
| C. A now, B later | Ship A; spec B separately when cross-device matters | Smallest first step | Two implementations to retire later |

Flag for the human: `CLAUDE.md` says auth tokens live in `sessionStorage`, never `localStorage`. Nothing here touches tokens or any auth file, and a visit timestamp is not a secret. It is still a new use of `localStorage` in a repo with that guardrail, so it needs the human's explicit decision before implementation. If approved: key the value per user (via `useAuthenticatedSession()`, no token store), store only ISO timestamps, and add a unit test that no token or email is written. `useSyncRateLimit` already uses `localStorage` for the cooldown, so there is precedent. Recommendation: **A**, then B as its own spec.

**(b) Where the sentence comes from**
| Option | How | Pros | Cons |
| --- | --- | --- | --- |
| 1. Existing Claude insight summary | Reuse `GET /api/insights` text | No new logic | Generation is heavy work that runs in a goroutine and can take up to 120 s; the text is not "since your last visit"; stale between updates; AI cost; the numbers are not guaranteed |
| 2. Deterministic template (recommended) | A pure frontend util (for example `buildCheckIn`) fills the sentence from transactions since the baseline, budgets from `GET /api/budgets`, and the net worth series | Instant once data is loaded, no AI cost, no data sent to a model, exact numbers, trivially unit-tested | Plainer wording; needs transactions filtered by date (engineering to confirm the existing transactions endpoint or loaded ledger supports this) and a net worth delta since a date, not only per month |
| 3. Template now, AI polish later | Option 2, with an optional Claude rewrite behind a flag | Best of both eventually | Extra work and extra gate review later |

Recommendation: **2**. The line must render fast, so it cannot wait on insight generation. The Claude insight card below keeps its current behavior.

**(c) What counts as a visit**
| Option | Rule | Problem |
| --- | --- | --- |
| Page load | Baseline is the previous load | A refresh a minute later shows "since 1 minute ago" |
| After an Update data click | Baseline is the last successful update | Answers "what did the update change", not "since I last looked" |
| Session with an idle gap (recommended) | Store `lastSeenAt` on each Overview view. On load, if more than 30 minutes have passed since `lastSeenAt`, set the baseline to `lastSeenAt` (a new visit); otherwise keep the existing baseline. Then write `lastSeenAt = now` | Two timestamps instead of one; the 30-minute gap is a product choice |

Recommendation: the session rule. Update data recomputes but never moves the baseline.

## Dashboard chrome (all dashboard pages)

### Update data button (preserved)
Today the Update data button lives in `frontend/src/views/Dashboard.tsx`, right-aligned in the page header block that sits under the section tabs, and the human likes that placement. It is restored in the sub-header row that holds the Overview, Transactions, Accounts, and Budgets tabs, right-aligned, on desktop and mobile. Behavior is unchanged from `handleUpdateData` and `useSyncRateLimit`:

| State | Condition today | Appearance |
| --- | --- | --- |
| Idle | `canSync` true and no sync running | Accent pill, refresh icon, "Update data"; text "Updated 9:41 AM" to its left (from `lastSyncedAt`; "Not updated yet" when null) |
| Busy | `transactionSyncBusy` or `insightsRefreshBusy` (sync, then insight polling up to 120 s) | Disabled, `accent-soft` background, spinner and "Updating…" |
| Cooling down | `canSync` false (one hour after the last sync, stored by `useSyncRateLimit`) | Disabled, neutral gray, "Next update in 42m 10s" (mobile: "Next in 42m 10s"), counts down each second, returns to idle at zero |

Rules:
- Click calls the existing `handleUpdateData`: sync, record the sync time, reload the ledger, then poll for the new insight. Error handling is unchanged: the dismissible error banner shows "Sync cooldown is active. You can refresh about once per hour." on 429 and "Update failed, try reconnecting via Connect bank." otherwise.
- Copy changes from today, both cosmetic: "Next refresh window 42m 10s" becomes "Next update in 42m 10s"; the rotating marquee phrases inside the old large button give way to a static "Updating…" (the phrases can stay in a visually hidden `role="status"` region). The helper line "You can refresh about once per hour." moves to the button tooltip.
- With no linked account the button is disabled and the time reads "Not updated yet" (see `overview-empty.html`). Engineering to confirm; if sync can run with no account, keep it enabled.
- Engineering note: `App.tsx` renders `DashboardSubNav` outside `Dashboard.tsx`, which owns the sync state. Pick the smallest change that keeps state in `useState` and `useContext` (for example render the sub-nav from `Dashboard.tsx`, or pass the button as children of `DashboardSubNav`). The `localStorage` cooldown key in `useSyncRateLimit` is existing behavior and not part of this work.
- On mobile with a bottom tab bar, the sub-header row holds only the time and the button. If the bottom bar is declined, tabs scroll in that row and the button becomes a 36px icon button named "Update data".

### Account menu
Today `frontend/src/components/Navbar/Navbar.tsx` shows, inline in the application variant, a pill with initials computed from the email, the raw email (truncated), and a text "Sign out" button. Replace all three with one round 36px accent button holding a generic user glyph (approved by the human). The button opens a dropdown:
- Muted label at the top: the email (truncated with ellipsis, full address in a tooltip).
- Divider, then one item: "Log out".
- Mobile: same menu, 264px wide, 44px items, anchored right.
- Extensible: the menu is a list; Profile, Settings, Connected banks, and Theme have reserved positions shown only in `chrome-states.html`. Do not render items whose destination does not exist.
- The theme toggle button stays as is until a Theme item exists.

Behavior and accessibility:
- Button: `aria-haspopup="menu"`, `aria-expanded` true or false, `aria-controls`, accessible name "Account menu". Menu: `role="menu"`; "Log out" is `role="menuitem"`; the email label is not focusable.
- Opens on click, Enter, or Space; focus moves to the first item. Closes on Escape (focus returns to the button), on outside click, on Tab, and after choosing an item. Arrow Up and Down, Home, and End move between items.
- "Log out" must call the existing logout handler that the Navbar already receives (`onTerminateSessionClicked`). The menu is presentation only.
- Out of scope and a human gate: any change to `AuthContext`, `frontend/src/auth`, token storage, or the logout flow itself. If the menu cannot be built without touching them, stop and ask.
- Wording is "Log out" in the menu. The landing page nav keeps "Sign in" for signed-out visitors.

## Spending by month redesign
- One bar per month, total settled spend, single accent family: `accent-tint` for past months, solid `accent-strong` for the current month. No per-category colors, no `Legend`; a three-item inline key (Past months, December so far, On pace).
- Current month: solid bar for spend so far plus a dashed outline to the projected month end (`spent / days_elapsed * days_in_month`, same formula as budgets) labeled "on pace $3.6k" in `accent-ink`.
- X ticks are plain month names; the current month is bold `accent-ink`.
- Leading months with zero spend are dropped (keep at least 3). Interior zero months show a flat baseline and "$0".
- Compact value labels above bars ($3.1k); tooltip has exact dollars.
- Drill-in: clicking or pressing Enter or Space on a bar selects the month (default: current). Below, top 4 categories as horizontal bars plus "Everything else", from `GET /api/insights/trends` (`months[].categories`).
- Stays on Recharts (`BarChart`, one `Bar`, `Cell`, `ReferenceLine` or custom label); no new dependency.
- Keep existing loading, error, and empty copy and the settled-only note.

## States (mockups)
- Empty, no account: headline "Connect an account to see your money here." with a primary button and a "look around with the demo" line; muted zero KPIs; ghost net worth and budgets cards; Update data disabled; check-in line hidden.
- Loading: skeleton shapes matching every card including the check-in line, `role="status"`, shimmer disabled under reduced motion; Update data disabled.
- Error: per-card message with `role="alert"` and a retry; other cards still render.
- Mobile 390: single column, check-in line first with a stacked layout, 2x2 KPIs, range control full width, drill-in list below the chart.

## Data needs
| Need | Source | Status |
| --- | --- | --- |
| Budgets, spent, projected, status, unbudgeted | `GET /api/budgets?month=` | Exists |
| Monthly totals and category split | `GET /api/insights/trends?months=` | Exists (last month is month to date) |
| Balances per account | `GET /api/accounts` | Exists |
| Insight summary and flags | `GET /api/insights` | Exists |
| Transactions since a date (check-in spending) | existing transactions data | Engineering to confirm a date filter or reuse the loaded ledger |
| Net worth history and change since a date | none | Does not exist |
| Last visit timestamps | browser storage (A) or `finsight.users` (B) | See check-in decisions |

### Net worth history
Migrations 001 to 005 hold no balance history; `finsight.accounts` keeps only the current `balance_current`. Options:
- **A (recommended v1): derive from transactions.** Start from today's assets minus liabilities (depository and investment minus credit and loan) and walk back reversing each transaction on its account. No migration. A frontend util beside `spendingFromTransactions`, or a server route needing an `openapi.yaml` update. Labeled "Estimated"; inaccurate for investments and loan interest; only reaches back to the earliest synced transaction. Walking back by transaction (not by month) also gives the "net worth since Dec 11" delta for the check-in line. Engineering must confirm transactions carry an account reference and the sign convention.
- **B: snapshot table** `finsight.balance_snapshots`, written on each sync, with `seeddemo` backfill. Accurate going forward; empty on day one. **DB migration, human gate.**
- **C:** A now, B later.
Criteria below assume A.

## Scope
- `DashboardOverview.tsx`, new Net worth and Budgets cards, restyled KPI strip, new check-in line component and its pure builder util, full-width Insights, new `InsightTrendChart` visuals, per-card states, tests.
- Dashboard chrome: `DashboardSubNav` (accent pill tabs plus the Update data slot), the Update data button moved out of the page header in `Dashboard.tsx` (logic unchanged), a new account menu component under `src/components/AccountMenu/`, and the matching edit in `Navbar.tsx`.
- Brand tokens in `frontend/src/index.css` to the chosen color, plus the white-on-brand audit.
- Shared types only in `src/types/index.ts`; HTTP only via `src/api/client.ts`; Tailwind and Recharts only.

## Non-goals
- No migration, route, or dependency unless the human picks B or a server-side A for net worth, or B for the visit timestamp.
- No changes to auth, `AuthContext`, token handling, Plaid Link, or deploy config.
- No change to sync logic, the rate limit, or the cooldown storage.
- No AI call for the check-in line; the Claude insight generation is untouched.
- No redesign of Transactions, Accounts, Budgets pages (see extras), beyond inheriting the new chrome and tokens.

## Acceptance criteria
1. Given a signed-in user with data, when Overview renders, then DOM order is top bar, sub-header row, header, check-in line, KPI strip, Net worth, Budgets and Spending by month (side by side at 1024px and wider), Insights.
2. Given budgets, then the Budgets card shows total used and limit, a month-elapsed marker, at most 4 lines sorted over, warning, ok, each with a text status, projected month end on warning lines, and `unbudgeted_spent`.
3. Given zero budgets, then the empty state with a link to Budgets shows; given a 500, then a `role="alert"` message shows and the rest still renders.
4. Given any budget is over, then the banner and red "Left in budgets" KPI show; given none, neither shows.
5. Given accounts and transactions, then net worth equals assets minus liabilities from `balance_current`, the delta equals current minus the first point of the range, and the card says "Estimated". Unit tests cover the util (depository only, depository plus credit, no transactions).
6. Given fewer than 2 months of history, then the card shows the value and "Not enough history yet" instead of a line.
7. Given the range control, then 3M, 6M, 1Y change the plotted points and are keyboard operable.
8. Given trends data, then Spending by month has one series, pale past bars, a solid current bar with a dashed projection, plain month ticks, and no Recharts `Legend`.
9. Given leading zero months, then they are omitted, keeping at least 3 months when available.
10. Given a bar is clicked or focused and Enter or Space pressed, then the category list updates to that month, shows top 4 plus "Everything else" summing to the month total, and the current month is default.
11. Given no linked account, then the empty hero with a Connect button shows and the check-in line is absent; given loading, the skeleton (including the check-in skeleton) shows with `role="status"`.
12. Given 390 wide, then there is no horizontal scroll and layout matches the mobile mockup.
13. Given dark mode, then all cards stay readable (screenshots attached).
14. Given the repo, when `cd frontend && npx tsc -b && npm run lint && npm run build` and tests run, then all pass with no `package.json` changes and no `fetch`, `axios.create`, or `any` added. Any new `localStorage` use is limited to the visit timestamps and only if the human approved option A.
15. Given any dashboard page at 1280 and 390 wide, then an "Update data" button is present in the sub-header row, right-aligned (on desktop in the same row as the section tabs), and it is not in the page header block.
16. Given the Update data button, then it shows idle with "Updated <time>", busy ("Updating…" with a spinner, disabled) while a sync or insight refresh runs, and cooling down (disabled, "Next update in <time>") when `canSync` is false; clicking when idle calls the existing `handleUpdateData` once; existing Dashboard sync tests still pass or are updated only for the changed copy.
17. Given the dashboard top bar, then no raw email appears in the header; a round "Account menu" button shows instead.
18. Given the account menu button, when it is clicked or activated with Enter or Space, then a menu opens with the email as a muted label and a single "Log out" item, `aria-expanded` is `true`, and focus is on "Log out".
19. Given the menu is open, when Escape is pressed, then it closes and focus returns to the button; when the page outside the menu is clicked, then it closes.
20. Given the menu is open, then Arrow keys, Home, and End move between items, Tab closes it, and the button has `aria-haspopup="menu"`.
21. Given "Log out" is chosen, then the existing logout handler runs exactly once and the diff shows no change under `src/auth` or `AuthContext`.
22. Given the menu, then it lists only items that work today (no Profile, Settings, Connected banks, or Theme).
23. Given the brand tokens, then primary actions, the active tab pill, active range segment, Update data button, and avatar use `accent` with `on-accent` text, no `bg-brand-*` fill has an unverified text color, and links use `accent-ink`.
24. Given budget status, then On track is a neutral chip, warnings are amber, over is red, positive deltas use no green, and every status has a text label; no green classes remain on the Overview.
25. Given a contrast check (axe or manual), then body text, chips, links, and the focus ring meet the ratios in the contrast table for the chosen color.
26. Given a stored previous visit, when Overview loads, then the check-in line shows the label "Since <Mon D>" and a sentence built from the template rules, and it appears without waiting for the Claude insight request.
27. Given no stored previous visit, then the label reads "Today" and the sentence begins "Here is where you stand today:".
28. Given the check-in builder, then unit tests cover: spending only; over budget (singular and plural); warning only; all on track; no budgets; net worth up; net worth down (plain ink, no red); net worth unavailable; zero spending; and the first-visit form. No sentence contains an em-dash.
29. Given the "Details" button, then it toggles three detail columns and an Insights link, with `aria-expanded` and `aria-controls`, operable by keyboard.
30. Given the check-in data is loading, then a same-height skeleton shows; given every source fails, then a `role="alert"` message with "Try again" shows and the KPI tiles still render; given only one source fails, then the clauses that can be built are shown.
31. Given a second Overview load within 30 minutes of the last, then the baseline does not move; given a load after 30 minutes, then the previous `lastSeenAt` becomes the baseline; given an Update data click, then the sentence recomputes and the baseline is unchanged.
32. Given the check-in implementation, then it makes no request to any AI or insight-generation endpoint and sends no transaction data anywhere new.

## How to verify visually
Agents run the real frontend with Playwright and mocked `/api` responses (sandbox fixtures) and attach screenshots. Do not design the harness here; capture:
- Fixtures: normal; no accounts (empty); budgets empty; one budget over; two over; trends with leading zero months; trends with zero interior month; fewer than 2 months of history; slow response (skeleton); 500 on each of budgets, trends, accounts, insights separately; a sync that returns 429.
- Check-in states: baseline stored (set the timestamp key in the browser context before load); no baseline; reload within 30 minutes; load after 30 minutes (mock the clock); transactions with zero spend; net worth down; all sources failing; one source failing; slow response.
- Viewports: 1280x800, 1024x768, 390x844; light and dark.
- Interactions: each range (3M, 6M, 1Y); select a different month bar by click and by keyboard; hover tooltip on one bar; expand and collapse the check-in details; open the account menu by click and by keyboard, press Escape, confirm focus; click Log out; click Update data and capture idle, busy, and cooling down (mock the clock).
- The chosen accent color, plus the other top 3 colors once each on Overview.
- Checks: no horizontal overflow, no console errors, no unmocked request.

## Risks
- Human gates: net worth snapshots (migration) under B or C; a server-side visit timestamp (migration plus a new route); none under A for either. The browser `localStorage` visit timestamp is not a token and touches no auth file, but it is a new use of `localStorage` under a guardrail that names tokens, so it is flagged for an explicit human decision. No new dependency or env var. Auth: the account menu must only call the existing logout handler; any change to `AuthContext`, `src/auth`, or token handling is a human gate and out of scope.
- The color choice recolors the whole app; pages not in this redesign inherit it, so the white-on-brand audit is required work, not optional polish. Light-fill colors (coral, gold) invert the text-color rule.
- Colors near red or amber (coral, gold, rose, graphite spark) weaken the meaning of budget status; not recommended.
- The check-in sentence is plain by design. A wrong number is worse than a plain sentence, so each clause is computed, tested, and omitted when its data is missing.
- Derived net worth can be wrong or flat with investments, loans, or short history; mitigated by the "Estimated" label, caveat line, and empty-history state. The "net worth since" clause inherits this and is dropped when history is too short.
- More parallel requests on one page; each card handles its own loading and error.
- Existing tests for Overview, Navbar, and the trend chart need rewriting.

## Open questions for the human
1. Accent color (it recolors the whole app): pick from the ten. Recommended: Ultraviolet (2), then Lagoon teal, then Plum.
2. Net worth source (gate): A derive from transactions (recommended, labeled Estimated), B snapshots via migration, or C both? Recommended: A now, B as its own spec later.
3. Last-visit storage (a decision, and a gate if server side): A browser `localStorage` per user (recommended), or B a server column via migration? Recommended: A now, B later if cross-device matters.
4. Check-in source: deterministic template (recommended), existing Claude insight, or template now with AI polish later?
5. What counts as a visit: session with a 30-minute idle gap (recommended), plain page load, or after an Update data click?

Decided by product (change on request): over-budget banner stays (hidden when nothing is over); lower sections (donut, merchants, money flow, history) stay as they are; "Sandbox data" suffix dropped; net worth derivation as a frontend util; Update data in the tab row, avatar as a glyph, and static "Updating…" are approved.

## Recommended extras
Each can be accepted or dropped on its own.
- **Mobile bottom tab bar** replacing the top nav links below 640px (shown in `overview-mobile.html`). Rationale: reachability and an app-like feel.
- **Transactions polish**: sticky search, category chips, grouped by day with day totals. Rationale: the landing promises search; the page should feel as good as the promise.
- **Accounts cards**: institution header, balance in large type, sync status. Rationale: consistent with Overview scale, and it extends the "home base" idea by showing each linked account once.
- **Budgets page progress rings and quick-add** ("Add budget" from a category in Overview). Rationale: shortens the path from insight to action.
- **Connect page**: step-by-step first run (Connect, Update data, Set a budget) with progress. Rationale: gets new users to a populated Overview and the first check-in line.
- **"Since last visit" highlights**: mark transactions and accounts that are new since the baseline with a small dot. Rationale: makes the check-in line clickable into the detail.
- **Notifications for over-budget** (roadmap, not built; not advertised). Rationale: natural next feature after the banner.
- **Account menu growth**: Profile, Settings, Connected banks, Theme as each destination ships. Rationale: the menu is the home for everything account-level.
