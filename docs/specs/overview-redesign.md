# Spec: Overview redesign

- Slug: overview-redesign
- Status: draft (revision 5: the over-budget alert moves into the check-in card)
- Mockups (open in a browser): `docs/specs/mockups/overview-redesign/` : `overview.html` (1280), `overview-mobile.html` (390, working Menu button), `mobile-nav.html` (menu closed, open on Overview, open on Budgets, the landing menu, interaction rules), `overview-empty.html`, `overview-loading.html`, `overview-over-budget.html` (the over-budget alert in the check-in card: one over, several over, first visit, loading, failure, budgets failed, mobile, plus the status palette), `overview-checkin-states.html` (collapsed, expanded, first visit, loading, failure, mobile), `chrome-states.html` (Update data states, account menu, future slots). Index: `docs/specs/mockups/README.md`.
- Supersedes the Overview half of `docs/specs/landing-overview-redesign.md`. Landing is `docs/specs/landing-redesign.md`.

## Decisions (made by the human)
- Headline for the landing is locked: "Personal finance, simplified." (see the landing spec).
- Accent color locked: Lagoon teal. The token table and contrast check are below.
- The check-in line above the KPI tiles and all its states are approved as they are.
- Update data stays in the sub-header row, next to the tabs on desktop (the human liked it there).
- The raw email in the header is replaced by a user icon button that opens a dropdown (email, Log out), built to grow.
- Mobile navigation is a hamburger (three-bar) menu button that opens a list of the views, replacing the earlier bottom tab bar idea.
- In scope: a net worth card, a budgets card, a cleaner Spending by month chart, and the one-line check-in above the KPI tiles.
- Everything else in the previous revision was approved ("everything else looks good").
- Asked of product, answered below: should the over-budget alert go where the check-in is. See "Over-budget alert".

## Problem
The Overview has no net worth view and no budgets, though budgets now exist (`DashboardBudgets.tsx`, `GET /api/budgets`). The "Spending by month" chart (`InsightTrendChart`) is a grouped bar chart with five saturated colors per month, an oversized legend, empty months, and an inconsistent "Dec (month to date)" tick. Insights sit in a sticky side column away from the numbers they explain, and nothing tells a returning user what changed since they last looked. The header shows a raw email next to a "Sign out" button, which is noisy and leaves no room to grow. On a 390px screen the section tabs are the only way to switch views and they scroll out of sight.

## Goal
One screen answers: what changed since I last checked in, how much am I worth, am I on track this month. Same clean quality bar as the landing: large numbers, restrained color, generous space. The top of every dashboard page is tidy: a quiet account menu, section navigation (tabs on desktop, a menu on mobile), and the Update data control.

## Audience
Signed-in users, including a first-time user with no linked account and a returning user who last visited days ago.

## Design principles
1. A one-line check-in first, then numbers: 32px KPI values, a 48px net worth value.
2. One accent color (Lagoon teal). The accent means brand and progress, never "good". Status colors are separate and always paired with a text label.
3. One series, one idea per chart; no legends with more than three entries.
4. Every card has designed loading, empty, and error states.
5. Cards are white, 20px radius, on a light gray page; no heavy borders.
6. One slot for "what needs your attention": the check-in card. No second banner.

## Accent color: Lagoon teal (locked)
Eight tokens. In code they map onto the Tailwind brand tokens in `frontend/src/index.css` (`@theme`, `--color-brand-*`, currently indigo); components use `brand-*` utilities, never raw hex.
| Token | Hex | Role |
| --- | --- | --- |
| `accent` | `#0B7285` | Fill for primary buttons, active tab pill and active mobile-menu row, active range segment, Update data button, avatar, logo tile |
| `on-accent` | `#FFFFFF` | Text and icons on `accent` |
| `accent-strong` | `#0B7285` | Lines and marks that must be seen on white: chart line, current-month bar, progress fill, focus ring |
| `accent-soft` | `#E1F4F8` | Washes: check-in label pill, read-only note, busy Update data background, selected rows |
| `accent-tint` | `#A9DCE6` | Past-month bars, "Everything else" bar (decorative; values are printed) |
| `accent-ink` | `#0B7285` | Text and links on white or gray: "Manage budgets", "View budgets", eyebrows, small arrows |
| `accent-dark` | `#5CD0E6` | Primary button fill and link text on black or dark surfaces, including dark mode |
| `on-accent-dark` | `#0B0E1A` | Text on `accent-dark` |

### Contrast, computed
WCAG 2.x ratios from the hex values (relative luminance with the sRGB transfer function), one decimal. This session had no shell; the figures were worked by hand and the implementation's axe check is the authority. Page gray `#F5F5F7`, dark page `#0B0E1A`. Targets: text 4.5 to 1, graphics and focus rings 3 to 1.
| Pairing | Ratio | Result |
| --- | --- | --- |
| `on-accent` on `accent` | 5.6 | Pass (4.5) |
| `accent-ink` on white / on gray / on `accent-soft` | 5.6 / 5.1 / 4.9 | Pass (4.5) |
| `accent-ink` on the alert row tint `#FFF5F5` (the "View budgets" link) | about 5.4 | Pass (4.5) |
| `accent-strong` on white / on gray | 5.6 / 5.1 | Pass (3.0) |
| `accent-dark` on dark page / on black | 10.6 / 11.6 | Pass |
| `on-accent-dark` on `accent-dark` | 10.6 | Pass |
| `accent-tint` on white | 1.5 | Decorative; every past bar has a printed value and a tooltip |

No pairing is below AA and no token was changed.

### Lagoon next to the status colors
- Hue: lagoon is about 190 degrees, amber about 32, red about 0, so it is more than 150 degrees from both.
- Bars: luminance teal 0.14, red 0.17, amber 0.28. Teal against amber is distinguishable by lightness (about 1.8 to 1). Teal against red is close in lightness (about 1.15 to 1), so for color-blind users they differ mainly by hue. Status therefore never depends on bar color: every row carries a text chip, over rows are full width with a soft red tint and the amount ("$112 / $100"), and warning rows show the projection.
- Neutral On track chip (achromatic gray) versus lagoon: the chip is gray text on a gray pill, the lagoon pills (check-in label) are teal text on a pale teal pill, so they do not blur. The first-visit "Today" label uses the neutral pill.
- Lagoon is darker and bluer than the rejected mint family.

Dark mode: buttons keep `accent` or switch to `accent-dark`; chart lines, links, and focus ring use `accent-dark`; past bars use `accent-dark` at about 30 percent opacity; washes use `accent-dark` at 12 percent.

Implementation note: changing the brand tokens recolors every page, so engineering must audit existing `text-white` on `bg-brand-*` fills (Navbar, Dashboard header, auth pages) and any `to-purple-*` gradients. White text on lagoon passes (5.6 to 1), so the audit is mostly about leftover indigo-specific classes.

## Status palette
Green is not used anywhere. Budget status uses neutral, amber, and red, plus a text label in every case.
| Meaning | Chip | Bar | Contrast |
| --- | --- | --- | --- |
| On track | Neutral gray chip, `#3A3A3C` on `#F0F0F3` | `accent-strong` (progress, not praise) | Text 10.0 to 1 |
| On pace to go over | Amber chip, `#92400E` on `#FEF3C7` | `#D97706` | Text 6.4 to 1; bar on white 3.2 to 1 |
| Over by $N | Red chip, `#B91C1C` on `#FEE2E2`, plus a soft red row tint | `#DC2626` | Text 5.3 to 1; bar on white 4.8 to 1 |
| Positive change (deltas) | Ink text with a small `accent-ink` up arrow, no green | n/a | Ink on white 16 to 1 |
| Negative change | Plain ink ("down $180") with a gray down arrow, not red, so red keeps one meaning: over a limit | n/a | n/a |
| Insight dots | Amber needs attention, gray steady, `accent-strong` new or informational | n/a | Decorative; text carries meaning |

See the design note panel at the bottom of `overview-over-budget.html`.

## Layout (top to bottom)
Top of every dashboard page (see "Dashboard chrome" below):
- **Top bar, desktop**: logo, Dashboard and Connect bank links, account menu button, theme toggle.
- **Top bar, mobile (below 768px)**: Menu button, logo, account menu button, theme toggle.
- **Sub-header row**: desktop shows the Overview, Transactions, Accounts, Budgets tabs on the left (active tab is an accent pill with `on-accent` text) and "Updated 9:41 AM" plus the Update data button on the right. Mobile shows no tabs: only the update time on the left and the Update data button on the right.

Page body:
1. **Header**: "Overview" title only.
2. **Check-in card** (see below): one sentence since the last visit, above the KPI tiles, with an optional second row for an over-budget alert inside the same card.
3. **KPI strip** (4): Cash, Spent this month (with "on pace" projection), Left in budgets (with days left), Credit owed. "Left in budgets" turns red with "N categories over" when over.
4. **Net worth** (full width): large value, delta over the range, "Estimated" pill, 3M / 6M / 1Y segmented control, one `accent-strong` line with soft fill and an end-point marker, one-line caveat.
5. **Budgets** and **Spending by month** side by side (stacked below 1024px). Budgets: total used of total limit with a month-elapsed marker on each bar; up to four lines sorted over, warning, ok then by percent used; status chip text per the palette; spent / limit; projected month end on warning lines; "Manage budgets" link; "Not in a budget" total from `unbudgeted_spent`. Over lines get a soft red tint. Empty: "Set a monthly limit to see how you are pacing." with a button to Budgets. Spending by month: see below.
6. **Insights** (full width, anchor `#insights`): one summary sentence, up to three flagged items with a dot and bold lead phrase, advice disclaimer. This longer card stays here; the check-in line at the top is the short version.
7. Below, unchanged for now: category donut, top merchants, money flow, insight history.

There is no separate over-budget banner under the KPI tiles any more: the alert is the second row of the check-in card (next section). The red "Left in budgets" KPI and the red rows in the Budgets card stay, because they are numbers and status, not alerts.

## Check-in line (approved)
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

### Over-budget alert (a second row in the check-in card)
Decision for the human's question ("should the alert go where the check-in is?"): **yes, one slot, no second banner.** The check-in card is the first thing a returning user reads, so a second surface under the KPI tiles splits attention and repeats the same call to action. The separate banner is removed; the alert becomes a second row inside the same card container. States are in `overview-over-budget.html`.

Where I would push back (kept small): the sentence's budget clause ("1 budget is over") still sits directly above a row that says the same thing. I kept the clause because the sentence rules are approved and read well on their own (and would be reused in any digest). If the repetition feels heavy on screen, the follow-up is to omit the over clause from the sentence whenever the row is showing. That is a copy-rule change, not a redesign, and is listed as an open question.

Design:
- The row sits under the sentence, inside the card, separated by spacing, with a soft red tint (`#FFF5F5`, 1px `#FECACA` border, 14px radius).
- Contents: a red circular icon with "!" (decorative), a red text chip "Over budget" (text `#B91C1C` on `#FEE2E2`), a sentence, and a link "View budgets" (accent-ink) to the Budgets tab. Never color only: the chip and the sentence carry the meaning.
- One over: "Entertainment is $12 over its $100 budget." (whole dollars; the category name in semibold.)
- Several over: "3 budgets are over their limits." with a Show / Hide button (`aria-expanded`, `aria-controls`) that expands a list, sorted by overage amount, largest first, up to 5 rows ("Entertainment, $12 over $100"); beyond 5 the last row reads "and N more". The collapsed row is the same height as the single case.
- Pace warnings ("on pace to go over") never trigger the row. They stay in the sentence and as the amber chip in the Budgets card, because a projection is not a fact and red keeps one meaning: a limit was actually passed.

Trigger and data source:
- Trigger: any budget in the current month whose status is `over` (spent greater than its limit) in the `GET /api/budgets` response that the Budgets card already uses. No new endpoint, no migration, no new field. Computed in the frontend with a small pure helper beside the check-in builder.
- Hidden when no budgets exist, none are over, the budgets request is loading or has failed, or there is no linked account (the whole card is hidden then).

State, not event:
- The row is derived on every render from the current budget data. It is **not dismissible**: no close button, no snooze, no "seen" flag, nothing written to the browser or the server (so no new `localStorage` use). It goes away only when the data stops saying a budget is over: the limit is raised, a refund posts, or the month rolls over.
- Consequence to accept: a user who knowingly overspent sees the row every visit until the month ends. This is intended; it is a state, and one row is quiet. The Show / Hide expansion is local and is not remembered.

Interaction with the check-in states (all mocked):
| Check-in state | Alert row |
| --- | --- |
| Default, one over | Row shows, names the category |
| Default, several over | Row shows a summary and a Show control |
| First visit ("Today") | Row shows, identical (it describes this month, not a change) |
| Sentence loading | Row renders as soon as budgets arrive, even while the sentence waits; no space is reserved before then (one small layout shift is accepted) |
| Sentence failed | Row still shows. A failure to build the sentence says nothing about whether a budget is over, and hiding the one actionable item because a summary failed would be wrong. Only "Try again" belongs to the sentence |
| Budgets request failed | No row. The app cannot know, so it never implies "all clear"; the Budgets card shows its own error and the sentence drops the budget clause |
| Details expanded | Row stays visible above or below the detail columns, unchanged |
| Pace warning only | No row |
| Update data clicked | Row recomputes from the refreshed budgets |

Accessibility: the row is a plain group inside the check-in region, not a live region, so it is read in order with the card and is not announced on every load. The icon is `aria-hidden`; the chip text and sentence carry the meaning. "View budgets" is a link; Show and Hide is a button with `aria-expanded` and `aria-controls`. Contrast: chip 5.3 to 1; ink on `#FFF5F5` above 15 to 1; link 5.4 to 1. At 390 the row stacks (icon and chip, sentence, list, then a full-width link with a 44px target).

### Data decisions for the check-in line (still open)
Recommendations are marked; the human has not decided these.

**(a) Where the last visit is stored**
| Option | How | Pros | Cons |
| --- | --- | --- | --- |
| A. Browser `localStorage` (recommended for v1) | Two timestamps under a per-user key, for example `finsight.visit.<userId>`; no tokens, no PII | No backend change, no migration, ships now | Per device and per browser; cleared with site data; a new device looks like a first visit |
| B. Server side on the user record | New column such as `finsight.users.last_seen_at`, a small route to read and bump it, `openapi.yaml` update | Cross-device, survives cleared storage | DB migration (human gate), new protected route, touches the users table |
| C. A now, B later | Ship A; spec B separately when cross-device matters | Smallest first step | Two implementations to retire later |

Flag for the human: `CLAUDE.md` says auth tokens live in `sessionStorage`, never `localStorage`. Nothing here touches tokens or any auth file, and a visit timestamp is not a secret. It is still a new use of `localStorage` in a repo with that guardrail, so it needs the human's explicit decision before implementation. If approved: key the value per user (via `useAuthenticatedSession()`, no token store), store only ISO timestamps, and add a unit test that no token or email is written. `useSyncRateLimit` already uses `localStorage` for the cooldown, so there is precedent. Recommendation: **A**, then B as its own spec. The over-budget alert row uses no storage at all.

**(b) Where the sentence comes from**
| Option | How | Pros | Cons |
| --- | --- | --- | --- |
| 1. Existing Claude insight summary | Reuse `GET /api/insights` text | No new logic | Generation is heavy work that runs in a goroutine and can take up to 120 s; the text is not "since your last visit"; stale between updates; AI cost; the numbers are not guaranteed |
| 2. Deterministic template (recommended) | A pure frontend util (for example `buildCheckIn`) fills the sentence from transactions since the baseline, budgets from `GET /api/budgets`, and the net worth series | Instant once data is loaded, no AI cost, no data sent to a model, exact numbers, trivially unit-tested | Plainer wording; needs transactions filtered by date (engineering to confirm) and a net worth delta since a date, not only per month |
| 3. Template now, AI polish later | Option 2, with an optional Claude rewrite behind a flag | Best of both eventually | Extra work and extra gate review later |

Recommendation: **2**. The line must render fast, so it cannot wait on insight generation.

**(c) What counts as a visit**
| Option | Rule | Problem |
| --- | --- | --- |
| Page load | Baseline is the previous load | A refresh a minute later shows "since 1 minute ago" |
| After an Update data click | Baseline is the last successful update | Answers "what did the update change", not "since I last looked" |
| Session with an idle gap (recommended) | Store `lastSeenAt` on each Overview view. On load, if more than 30 minutes have passed since `lastSeenAt`, set the baseline to `lastSeenAt` (a new visit); otherwise keep the existing baseline. Then write `lastSeenAt = now` | Two timestamps instead of one; the 30-minute gap is a product choice |

Recommendation: the session rule. Update data recomputes but never moves the baseline.

## Dashboard chrome (all dashboard pages)

### Update data button (preserved)
Today the Update data button lives in `frontend/src/views/Dashboard.tsx`, right-aligned in the page header block that sits under the section tabs, and the human likes that placement. It is restored in the sub-header row that holds the tabs, right-aligned, on desktop and mobile. Behavior is unchanged from `handleUpdateData` and `useSyncRateLimit`:

| State | Condition today | Appearance |
| --- | --- | --- |
| Idle | `canSync` true and no sync running | Accent pill, refresh icon, "Update data"; text "Updated 9:41 AM" to its left (from `lastSyncedAt`; "Not updated yet" when null) |
| Busy | `transactionSyncBusy` or `insightsRefreshBusy` (sync, then insight polling up to 120 s) | Disabled, `accent-soft` background, spinner and "Updating…" |
| Cooling down | `canSync` false (one hour after the last sync, stored by `useSyncRateLimit`) | Disabled, neutral gray, "Next update in 42m 10s" (mobile: "Next in 42m 10s"), counts down each second, returns to idle at zero |

Rules:
- Click calls the existing `handleUpdateData`: sync, record the sync time, reload the ledger, then poll for the new insight. Error handling is unchanged: the dismissible error banner shows "Sync cooldown is active. You can refresh about once per hour." on 429 and "Update failed, try reconnecting via Connect bank." otherwise.
- Copy changes from today, both cosmetic: "Next refresh window 42m 10s" becomes "Next update in 42m 10s"; the rotating marquee phrases inside the old large button give way to a static "Updating…" (the phrases can stay in a visually hidden `role="status"` region). The helper line "You can refresh about once per hour." moves to the button tooltip.
- With no linked account the button is disabled and the time reads "Not updated yet" (see `overview-empty.html`). Engineering to confirm; if sync can run with no account, keep it enabled.
- On mobile (below 768px) the tab strip is not rendered, so the sub-header row holds only the time and the button; the button keeps its text label at 390 wide. Update data is never placed inside the Menu sheet.
- Open question (wiring, below): how the button reaches the sub-header row.

### Account menu
Today `frontend/src/components/Navbar/Navbar.tsx` shows, inline in the application variant, a pill with initials computed from the email, the raw email (truncated), and a text "Sign out" button. Replace all three with one round 36px accent button holding a generic user glyph (recommended; glyph versus initials is still open). The button opens a dropdown:
- Muted label at the top: the email (truncated with ellipsis, full address in a tooltip).
- Divider, then one item: "Log out".
- Mobile: same menu, 264px wide, 44px items, anchored right. The button keeps a 36px circle with a 44px hit area.
- Extensible: the menu is a list; Profile, Settings, Connected banks, and Theme have reserved positions shown only in `chrome-states.html`. Do not render items whose destination does not exist.
- The theme toggle button stays as is until a Theme item exists.

Behavior and accessibility:
- Button: `aria-haspopup="menu"`, `aria-expanded` true or false, `aria-controls`, accessible name "Account menu". Menu: `role="menu"`; "Log out" is `role="menuitem"`; the email label is not focusable.
- Opens on click, Enter, or Space; focus moves to the first item. Closes on Escape (focus returns to the button), on outside click, on Tab, and after choosing an item. Arrow Up and Down, Home, and End move between items.
- "Log out" must call the existing logout handler that the Navbar already receives (`onTerminateSessionClicked`). The menu is presentation only.
- Out of scope and a human gate: any change to `AuthContext`, `frontend/src/auth`, token storage, or the logout flow itself. If the menu cannot be built without touching them, stop and ask.
- Wording is "Log out" in the menu. The landing page nav keeps "Sign in" for signed-out visitors.
- Only one overlay is open at a time: opening the account menu closes the mobile view menu, and the reverse.

### Mobile navigation (new)
Problem: below 768px the Overview, Transactions, Accounts, and Budgets tabs scroll horizontally and the human asked how a user reaches the other views. Solution: a hamburger Menu button and a sheet. States are in `mobile-nav.html`; a working version is in `overview-mobile.html`. The earlier bottom tab bar idea is removed.

Design:
- **Where it sits**: left of the logo, in the top bar, 44 by 44px hit area, three-bar icon. Recommendation: left, because it labels navigation (what page am I on) and keeps the right edge for account and theme, so the two overlays never open from the same corner. Layout at 390: Menu 44, logo, then account 36 and theme 36 (each with a 44px hit area) with 12px between.
- **Open state**: a sheet that drops from the header over the page, full width, 20px bottom radius, with the page dimmed behind it. Rows (48px, 17px type): Overview, Transactions, Accounts, Budgets. The current view uses the lagoon active style (accent fill, `on-accent` text, `aria-current="page"`), identical to the desktop tab pill. A divider, then a secondary muted row: Connect bank. Connect bank is included because the mobile top bar has no link row, so it has no other entry point on a phone today.
- **Tab strip on mobile**: not rendered below the md breakpoint (768px), and not just hidden with CSS, so it is out of the tab order and the accessibility tree. Justification: two controls for one job is clutter, a scrolling strip hides what is off screen, and the sheet shows all four views at once at a comfortable touch size. The page `h1` already names where you are. At md and above the strip returns and the Menu button is not rendered.
- **Update data**: stays in the sub-header row (time left, button right), always one tap away, never inside the sheet.
- **Landing**: the signed-out landing gets the same Menu button and sheet (What it does, Security, Questions, Sign in); see the landing spec.

Behavior and accessibility:
- Button: `aria-label="Menu"`, `aria-expanded` true or false, `aria-controls` pointing at the sheet. The icon turns into an X while open (the Menu button is the X, so there is no separate close button).
- The sheet is a `nav` (`aria-label="Dashboard sections"`; landing: "Site") with links, a disclosure pattern, not `role="menu"` (items are navigation links, not actions).
- Opens on tap, Enter, or Space; focus moves to the current view's link. The page behind is dimmed and does not scroll.
- Closes on: the X, a tap on the dimmed page, Escape, choosing an item, any route change, and resizing to 768px or wider. Closing by X, dimmed page, or Escape returns focus to the Menu button; choosing an item moves focus to the new page heading.
- Focus is trapped among the Menu button and the sheet links while open; Tab and Shift+Tab wrap.
- Reduced motion: no slide or fade.
- Implementation hint (not prescriptive): one shared `MobileNavSheet` component used by the dashboard and the landing; state in `useState` in the Navbar; route-change close via the existing router location. No dependency.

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
- Empty, no account: headline "Connect an account to see your money here." with a primary button and a "look around with the demo" line; muted zero KPIs; ghost net worth and budgets cards; Update data disabled; check-in card hidden.
- Loading: skeleton shapes matching every card including the check-in line, `role="status"`, shimmer disabled under reduced motion; Update data disabled.
- Error: per-card message with `role="alert"` and a retry; other cards still render.
- Mobile 390: Menu button in the header, no tabs, single column, check-in card first with a stacked layout (the alert row stacks inside it), 2x2 KPIs, range control full width, drill-in list below the chart.

## Data needs
| Need | Source | Status |
| --- | --- | --- |
| Budgets, spent, projected, status, unbudgeted | `GET /api/budgets?month=` | Exists |
| Over-budget alert (which budgets are over, by how much) | Same `GET /api/budgets` response (status, spent, limit) | Exists, no new endpoint |
| Monthly totals and category split | `GET /api/insights/trends?months=` | Exists (last month is month to date) |
| Balances per account | `GET /api/accounts` | Exists |
| Insight summary and flags | `GET /api/insights` | Exists |
| Transactions since a date (check-in spending) | existing transactions data | Engineering to confirm a date filter or reuse the loaded ledger |
| Net worth history and change since a date | none | Does not exist |
| Last visit timestamps | browser storage (A) or `finsight.users` (B) | See check-in decisions |

### Net worth history (source still open)
Migrations 001 to 005 hold no balance history; `finsight.accounts` keeps only the current `balance_current`. Net worth is assets minus liabilities: depository and investment count as assets, credit and loan as liabilities, type `other` is not counted. Options:
- **A (recommended v1): derive from transactions.** Start from today's assets minus liabilities and walk back reversing each transaction on its account. No migration. A frontend util beside `spendingFromTransactions`, or a server route needing an `openapi.yaml` update. Labeled "Estimated"; inaccurate for investments and loan interest (price changes and interest are not transactions, so they are left out of the history line); only reaches back to the earliest synced transaction. Walking back by transaction (not by month) also gives the "net worth since Dec 11" delta for the check-in line. Engineering must confirm transactions carry an account reference and the sign convention.
- **B: snapshot table** `finsight.balance_snapshots`, written on each sync, with `seeddemo` backfill. Accurate going forward; empty on day one. **DB migration, human gate.**
- **C:** A now, B later.
Criteria below assume A.

## Scope
- `DashboardOverview.tsx`, new Net worth and Budgets cards, restyled KPI strip, new check-in card component (sentence plus the over-budget alert row) and its pure builder util, full-width Insights, new `InsightTrendChart` visuals, per-card states, tests.
- Dashboard chrome: `DashboardSubNav` (accent pill tabs on desktop, not rendered on mobile, plus the Update data slot), the Update data button moved out of the page header in `Dashboard.tsx` (logic unchanged), a new account menu component under `src/components/AccountMenu/`, a shared mobile menu component, and the matching edits in `Navbar.tsx`.
- Brand tokens in `frontend/src/index.css` to lagoon, plus the white-on-brand audit.
- Shared types only in `src/types/index.ts`; HTTP only via `src/api/client.ts`; Tailwind and Recharts only.

## Non-goals
- No migration, route, or dependency unless the human picks B or a server-side A for net worth, or B for the visit timestamp.
- No changes to auth, `AuthContext`, token handling, Plaid Link, or deploy config.
- No change to sync logic, the rate limit, or the cooldown storage.
- No AI call for the check-in line; the Claude insight generation is untouched.
- No new endpoint, field, or storage for the over-budget alert; no dismissing or snoozing it.
- No redesign of Transactions, Accounts, Budgets pages (see extras), beyond inheriting the new chrome and tokens.
- No bottom tab bar.

## Acceptance criteria
1. Given a signed-in user with data, when Overview renders, then DOM order is top bar, sub-header row, header, check-in card, KPI strip, Net worth, Budgets and Spending by month (side by side at 1024px and wider), Insights.
2. Given budgets, then the Budgets card shows total used and limit, a month-elapsed marker, at most 4 lines sorted over, warning, ok, each with a text status, projected month end on warning lines, and `unbudgeted_spent`.
3. Given zero budgets, then the empty state with a link to Budgets shows; given a 500, then a `role="alert"` message shows and the rest still renders.
4. Given any budget is over, then the red "Left in budgets" KPI shows and the alert row appears in the check-in card (criteria 41 to 47); given none, neither shows. No separate banner exists under the KPI tiles.
5. Given accounts and transactions, then net worth equals assets minus liabilities from `balance_current`, the delta equals current minus the first point of the range, and the card says "Estimated". Unit tests cover the util (depository only, depository plus credit, no transactions).
6. Given fewer than 2 months of history, then the card shows the value and "Not enough history yet" instead of a line.
7. Given the range control, then 3M, 6M, 1Y change the plotted points and are keyboard operable.
8. Given trends data, then Spending by month has one series, pale past bars, a solid current bar with a dashed projection, plain month ticks, and no Recharts `Legend`.
9. Given leading zero months, then they are omitted, keeping at least 3 months when available.
10. Given a bar is clicked or focused and Enter or Space pressed, then the category list updates to that month, shows top 4 plus "Everything else" summing to the month total, and the current month is default.
11. Given no linked account, then the empty hero with a Connect button shows and the check-in card is absent; given loading, the skeleton (including the check-in skeleton) shows with `role="status"`.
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
23. Given the brand tokens, then primary actions, the active tab pill, the active mobile-menu row, active range segment, Update data button, and avatar use `accent` with `on-accent` text, no `bg-brand-*` fill has an unverified text color, and links use `accent-ink`; the values are the lagoon hex codes in the token table.
24. Given budget status, then On track is a neutral chip, warnings are amber, over is red, positive deltas use no green, and every status has a text label; no green classes remain on the Overview.
25. Given a contrast check (axe or manual), then body text, chips, links, and the focus ring meet the ratios in the lagoon contrast table.
26. Given a stored previous visit, when Overview loads, then the check-in line shows the label "Since <Mon D>" and a sentence built from the template rules, and it appears without waiting for the Claude insight request.
27. Given no stored previous visit, then the label reads "Today" and the sentence begins "Here is where you stand today:".
28. Given the check-in builder, then unit tests cover: spending only; over budget (singular and plural); warning only; all on track; no budgets; net worth up; net worth down (plain ink, no red); net worth unavailable; zero spending; and the first-visit form. No sentence contains an em-dash.
29. Given the "Details" button, then it toggles three detail columns and an Insights link, with `aria-expanded` and `aria-controls`, operable by keyboard.
30. Given the check-in data is loading, then a same-height skeleton shows; given every source fails, then a `role="alert"` message with "Try again" shows and the KPI tiles still render; given only one source fails, then the clauses that can be built are shown.
31. Given a second Overview load within 30 minutes of the last, then the baseline does not move; given a load after 30 minutes, then the previous `lastSeenAt` becomes the baseline; given an Update data click, then the sentence recomputes and the baseline is unchanged.
32. Given the check-in implementation, then it makes no request to any AI or insight-generation endpoint and sends no transaction data anywhere new.
33. Given a dashboard page at 390 wide, then the header shows a Menu button (accessible name "Menu", at least 44 by 44px) to the left of the logo, then the account button and theme toggle on the right, and the section tab strip is not in the DOM.
34. Given the Menu button is activated by tap, Enter, or Space, then a sheet opens listing Overview, Transactions, Accounts, Budgets, and a divided secondary "Connect bank"; `aria-expanded` is `true`; focus moves to the current view's link; the page behind is dimmed and does not scroll.
35. Given any view is current, then its row in the sheet uses the accent fill with `on-accent` text and `aria-current="page"`, every row is at least 48px tall, and no other row has the active style.
36. Given the sheet is open, when the X, the dimmed page, or Escape is used, then it closes and focus returns to the Menu button; when a row is chosen, then it navigates, closes, and focus moves to the new page heading; Tab and Shift+Tab wrap within the Menu button and the sheet links.
37. Given the sheet is open, when the viewport is resized to 768px or wider, then the sheet closes, the Menu button is not rendered, and the tab strip shows.
38. Given the account menu is open, when the Menu button is activated, then the account menu closes and the sheet opens, and the reverse; never both at once.
39. Given the Menu button and sheet, then the button has `aria-label="Menu"`, `aria-expanded`, and `aria-controls` matching the sheet id, the sheet is a `nav` labeled "Dashboard sections" with links (not `role="menu"`), and reduced motion removes the slide and fade.
40. Given the repo, then there is no bottom tab bar, and the mobile menu adds no dependency and no `localStorage` use.
41. Given exactly one budget with status over, when Overview renders, then the check-in card contains a second row with the text chip "Over budget" and the sentence "{Name} is ${over} over its ${limit} budget." in whole dollars, plus a link "View budgets" to the Budgets tab; the card is one container (one `section`), and there is no banner elsewhere.
42. Given two or more budgets over, then the row reads "{N} budgets are over their limits." with a Show button (`aria-expanded` false, `aria-controls` set) that toggles a list sorted by overage amount, largest first, at most 5 rows plus "and N more"; the collapsed row is the same height as the single case.
43. Given a budget with status "on pace to go over" and none over, then no alert row renders, and the pace text still appears in the sentence and as an amber chip in the Budgets card.
44. Given the alert row, then it has no close, dismiss, or snooze control, writes nothing to `localStorage`, `sessionStorage`, or the server, and disappears only when a refetch of budgets reports none over (verified by changing the mocked budgets response and clicking Update data).
45. Given the first-visit state (label "Today"), then the alert row renders identically; given the sentence is loading, then the alert row renders as soon as budgets resolve; given the sentence failed, then the alert row still renders next to the `role="alert"` error.
46. Given the budgets request fails or is loading, then no alert row renders and no "on track" claim is made from missing data.
47. Given the alert row at 390 wide, then it stacks (icon and chip, sentence, list, then a link at least 44px tall), nothing overflows, the icon is `aria-hidden`, the chip text carries the meaning, and axe reports no contrast violations (chip 5.3 to 1, link 5.4 to 1 on the row tint).
48. Given the alert implementation, then it calls no new endpoint and adds no field to `backend/openapi.yaml`; it reads the same budgets data as the Budgets card.

## How to verify visually
Agents run the real frontend with Playwright and mocked `/api` responses (sandbox fixtures) and attach screenshots. Do not design the harness here; capture:
- Fixtures: normal; no accounts (empty); budgets empty; one budget over; two over; three over (expanded and collapsed); six over (the "and N more" row); pace warning only (no row); trends with leading zero months; trends with zero interior month; fewer than 2 months of history; slow response (skeleton); 500 on each of budgets, trends, accounts, insights separately; a sync that returns 429; a budgets response that changes from over to not over after Update data.
- Check-in states: baseline stored (set the timestamp key in the browser context before load); no baseline; reload within 30 minutes; load after 30 minutes (mock the clock); transactions with zero spend; net worth down; all sources failing; one source failing; slow response; each combined with one over, several over, and none over.
- Viewports: 1280x800 (desktop states: tabs row with Update data idle, busy, and cooling down; account menu open), 1024x768, 390x844; light and dark.
- Mobile menu at 390x844: closed (header with Menu, logo, account, theme; sub-header with time and Update data); open with Overview current; open with Budgets current (navigate there first); open with the account menu pressed next (confirm only one overlay); closed again via X, via tap outside, and via Escape (confirm focus on the Menu button each time); choose Transactions (confirm navigation, close, and heading focus); resize to 1280 with the sheet open (confirm it closes and tabs show).
- Alert row: click Show and Hide (confirm `aria-expanded`); click View budgets (confirm navigation); reload and confirm the row returns (not dismissible); confirm the row is absent with pace-only data and with a failed budgets request.
- Interactions: each range (3M, 6M, 1Y); select a different month bar by click and by keyboard; hover tooltip on one bar; expand and collapse the check-in details; open the account menu by click and by keyboard, press Escape, confirm focus; click Log out; click Update data and capture idle, busy, and cooling down (mock the clock).
- Lagoon on the status colors: one screenshot with an on-track, a warning, and an over row visible together.
- Checks: no horizontal overflow, no console errors, no unmocked request.

## Risks
- Human gates: net worth snapshots (migration) under B or C; a server-side visit timestamp (migration plus a new route); none under A for either. The browser `localStorage` visit timestamp is not a token and touches no auth file, but it is a new use of `localStorage` under a guardrail that names tokens, so it is flagged for an explicit human decision. No new dependency or env var. Auth: the account menu must only call the existing logout handler; any change to `AuthContext`, `src/auth`, or token handling is a human gate and out of scope. The mobile menu touches only `Navbar.tsx`, `DashboardSubNav`, and a new component; it needs no auth file. The over-budget alert needs none of these: no migration, no route, no storage.
- The color choice recolors the whole app; pages not in this redesign inherit it, so the white-on-brand audit is required work, not optional polish.
- Lagoon and red bars are close in lightness (about 1.15 to 1); every status carries a text label and over rows carry a tint and amount, so color is never the only signal.
- The check-in sentence is plain by design. A wrong number is worse than a plain sentence, so each clause is computed, tested, and omitted when its data is missing.
- Alert fatigue: a non-dismissible red row can become noise for a user who plans to overspend one category. Mitigated by keeping it one quiet row, summarizing several into one line, and letting the month roll it away. If this proves annoying in use, the answer is a user setting later, not a per-visit dismiss.
- Layout shift: the row can appear after the sentence skeleton resolves (it depends on budgets only). One small shift is accepted; reserving space would leave a blank band for the common not-over case.
- Derived net worth can be wrong or flat with investments, loans, or short history; mitigated by the "Estimated" label, caveat line, and empty-history state. The "net worth since" clause inherits this and is dropped when history is too short.
- Mobile menu: a focus trap and scroll lock are easy to get wrong; the criteria above and the screenshot list cover open, close, and focus return. Removing the tab strip below 768px changes any existing test that queries tabs at mobile width.
- More parallel requests on one page; each card handles its own loading and error.
- Existing tests for Overview, Navbar, and the trend chart need rewriting; any test that asserts the old over-budget banner must change.

## Open questions for the human
Recommendations are given; none is decided.
1. Net worth source (gate): A derive from transactions (recommended, labeled Estimated), B snapshots via migration, or C both? Recommended: A now, B as its own spec later.
2. Last-visit storage (a decision, and a gate if server side): A browser `localStorage` per user (recommended), or B a server column via migration? Recommended: A now, B later if cross-device matters.
3. Check-in sentence source: deterministic template (recommended), existing Claude insight, or template now with AI polish later?
4. What counts as a visit: session with a 30-minute idle gap (recommended), plain page load, or after an Update data click?
5. Account button: a generic user glyph (recommended: calm, no email fragments on screen shares) or initials? Either keeps the same layout.
6. How Update data is wired into the tab row: `App.tsx` renders `DashboardSubNav` outside `Dashboard.tsx`, which owns the sync state. Options: (i) render the sub-nav from `Dashboard.tsx` or a shared dashboard layout route that owns the sync state and passes the button as children (recommended: smallest change, state stays in `useState` and `useContext`); (ii) add a small context for sync state read by both. Engineering to confirm; behavior of the button does not change either way.
7. Over-budget alert: keep the sentence's "N budgets are over" clause while the row is showing (recommended, approved copy) or drop it when the row shows to avoid saying it twice?

Decided by product (change on request): the over-budget alert is a second row in the check-in card, not a banner, not dismissible, and the old banner under the KPIs is removed; lower sections (donut, merchants, money flow, history) stay as they are; "Sandbox data" suffix dropped; net worth derivation as a frontend util; static "Updating…" in the busy state; Menu button left of the logo, tab strip not rendered below 768px, Connect bank in the menu as a secondary item; Update data never inside the menu.

## Recommended extras
Each can be accepted or dropped on its own.
- **Transactions polish**: sticky search, category chips, grouped by day with day totals. Rationale: the landing promises search; the page should feel as good as the promise.
- **Accounts cards**: institution header, balance in large type, sync status. Rationale: consistent with Overview scale, and it extends the "home base" idea by showing each linked account once.
- **Budgets page progress rings and quick-add** ("Add budget" from a category in Overview). Rationale: shortens the path from insight to action.
- **Connect page**: step-by-step first run (Connect, Update data, Set a budget) with progress. Rationale: gets new users to a populated Overview and the first check-in line.
- **"Since last visit" highlights**: mark transactions and accounts that are new since the baseline with a small dot. Rationale: makes the check-in line clickable into the detail.
- **Notifications for over-budget** (roadmap, not built; not advertised). Rationale: natural next feature after the alert row, for people who do not open the site daily.
- **Account menu growth**: Profile, Settings, Connected banks, Theme as each destination ships. Rationale: the menu is the home for everything account-level.
