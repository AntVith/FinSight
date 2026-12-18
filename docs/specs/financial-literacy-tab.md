# Spec: Learn tab (financial literacy)

- Slug: financial-literacy-tab
- Status: draft. Migration 006 (progress plus profile including income band) APPROVED by the human. Financial data read for the panel APPROVED by the human (GET /api/budgets, GET /api/insights/trends, GET /api/accounts only; browser-side only).
- Supersedes: fin-literacy-tax-programs, fin-literacy-fundamentals, fin-literacy-gamification-architecture

## Problem
FinSight shows where money went but never teaches what to do with it. Users with small balances and young adults get little from a dashboard of small numbers, and everyday tax moves and new programs (Trump accounts) go unused because people do not know they exist. There is no per-user learning state in the backend today (migrations 001 to 005 cover users, auth, accounts, budgets, insight history).

## User value
- Ten short lessons ("the basics") on accounts, cards, budgeting, safety nets, scams, compound interest, tax-year prep, and Trump accounts, usable at $20 or $20,000.
- Lessons tailored to what the user tells us about themselves, so the tab is a reason to return.
- Progress that follows the user across devices, shown as a sprout that grows into a money tree. Mastery only, never spending.

## Phases
- Phase 1 (this spec): static typed content, server-synced progress, optional "About you" profile, "your numbers" panel, level icon.
- Phase 2 (separate spec): Claude-personalized lessons, more lessons beyond the basics. Own gate approvals.

## Scope (Phase 1)
Tab and content
- Tab "Learn" in `DashboardSubNav`. Routes `/dashboard/learn` and `/dashboard/learn/:lessonId`. Usable with no linked accounts.
- Static TypeScript modules in `src/content/`, types in `src/types/index.ts`, no new dependency. Lesson: id, title, 150 to 300 word body, 3 question quiz with explanations, track, fixed XP, sources, `taxYear` (2026) and `lastReviewed`.
- Launch content: exactly 10 lessons, "the basics", in two tracks.
  - Track "Money foundations" (6): 1 Debit cards vs credit cards; 2 Checking, savings, and other account types; 3 Budgeting with the 50/30/20 rule; 4 Build your emergency fund; 5 Spot scams and protect your accounts; 6 How compound interest works.
  - Track "Taxes and programs" (4): 7 What a Trump account is; 8 Trump accounts for children: seed money and contribution limit; 9 Your tax-year checklist: what to gather; 10 Deductions vs credits: the common ones.
- Trump account lessons (7, 8) use only IRS-confirmed facts (seed for births 2025 to 2028, $5,000 annual limit, Form 4547). Withdrawal, age-18, investment, and election deadline rules stay out until confirmed on irs.gov.
- Calculators as pure functions plus Recharts: compound growth, emergency-fund target, 50/30/20 split. Defaults are small ($25 per month). Debt payoff is deferred.
- No product or brand names in lessons.

Trust and freshness (no lawyer or CPA review at launch)
- Every lesson shows "General education, not tax or legal advice" and "Tax year X, last reviewed <date>" with a source link.
- All dated tax figures live only in one `facts` module as `KeyFact { label, value, taxYear, sourceUrl }`; lesson prose renders from facts and never hardcodes figures. Only facts confirmed from a primary source (irs.gov) may be added. A test fails if any lesson is over 120 days old or any fact lacks `taxYear` or `sourceUrl`. All tax content is taxYear 2026 with a `lastReviewed` date, and is re-evaluated every January after the IRS inflation release (and on new law): facts still valid are re-stamped, the rest are replaced.
- Residual risk, stated plainly: without professional review a lesson can still be wrong or go stale, and a user might act on it. Mitigations reduce but do not remove this; the named owner of each January review is an open question.

"About you" (optional, in Learn only)
- Collected only inside the Learn tab, never at sign-up, never required. Every question is skippable, editable, and deletable.
- Fields: `monthly_income_band` (nullable enum chosen by the user: `under_2k`, `2k_4k`, `4k_6k`, `6k_9k`, `9k_plus`), `has_children` (boolean), `has_student_loans` (boolean). No number or ages of children.
- Income is stored as a band, not an exact amount, which limits sensitivity. The server validates the value against the enum and rejects anything else. The band is nullable, deletable, never logged, never sent to Claude or any third party, and not shown outside the user's own session. The panel uses the band midpoint and labels results "approximate".
- All values are user-declared, never inferred from Plaid or transactions. Income is sensitive financial data, so storing it was approved by the human with migration 006.
- CTAs in the Learn tab: "Add your income to maximize your learn experience", "Do you have children?", "Do you have student loans?". Once answered, each CTA becomes an "Edit" link plus "Remove". Copy never states eligibility.

Server-side state (migration 006: HUMAN GATE, APPROVED by the human)
- Append-only idempotent migration in schema `finsight`: `learn_progress` (`user_id`, `lesson_id`, `completed_at`, unique per user and lesson, `ON DELETE CASCADE`) and `learn_profile` (`user_id` primary key, nullable `monthly_income_band`, `has_children`, `has_student_loans`, `updated_at`, cascade on user delete). Nothing else is stored.
- XP, level, and badges are derived on the client from completed lesson IDs and the content table; not stored. Quiz scores are not stored.
- Repository in `backend/db/repository/`; handlers in `backend/api/`. Routes inside the `authService.BearerMiddleware` group: `GET /api/learn/progress` (completed lessons plus profile), `PUT /api/learn/progress/{lesson_id}` (idempotent), `DELETE /api/learn/progress`, `PUT /api/learn/profile` (partial update, null clears a field), `DELETE /api/learn/profile`. Server validates lesson ID format and length, caps count per user, and rejects any income band outside the enum. Profile values never appear in logs. `backend/openapi.yaml` and `README.md` updated in the same change.

Frontend behavior
- `LearnContext` (`useState` + `useContext`) loads progress through `src/api/client.ts` only. Completion is optimistic with rollback and an error message. Loading and error states; a failed save never blocks reading.
- Levels from cumulative XP, shown with a sprout SVG in the Learn tab and `AccountMenu`: 1 Sprout, 2 Seedling, 3 Sapling, 4 Young tree, 5 Money tree. Badges only for learning milestones (first lesson, track finished); first-try quiz results are not stored.
- Profile sorts and highlights lessons (Trump account lessons first when `has_children` is true).

Learn page layout (tabs; mockups in `docs/specs/mockups/learn-tabs/`)
- Replaces the single long scroll. Under the page title, one tab strip with three tabs: "You", "Money foundations", "Taxes and programs". Tracks come from `tracks` in `src/content/lessons.ts`; a new track adds a tab.
- Style: underline tabs with a progress ring and "n of m" per track tab; the You tab shows the small level icon and level name. This is deliberately not pill-shaped, so it never reads as the dashboard sub-nav above it.
- You tab: "Pick up where you left off" card (next incomplete lesson, or "Start first lesson" for a new user) with a small "Continue" button; the lesson title is plain text beside it, never inside the button. Desktop is two columns. Left: level card (big icon, XP to next level, ladder Sprout to Money tree), then Badges, then Your numbers. Right: About you, then Picked for you directly below it (at most 2 lessons chosen by profile). Mobile is one column in this order: resume, level, badges, About you, Picked for you, Your numbers (tailoring comes before the data panel). Answered About you rows collapse to one line (question, answer, Edit, Remove); unanswered rows show the chips.
- Track tabs: track title, blurb, "n of m completed", XP earned in the track, a small Continue or Start button with the lesson title as text beside it, then lesson rows. Completed rows are compact and light: check mark, title, earned XP only, no quiz count and no "Completed" pill (the check carries a visually hidden "Completed"). Up next and Not started rows keep the "3 quiz questions" line, XP, and state, so unfinished lessons stand out. Completed lessons stay readable, and the quiz can be retaken for practice with no extra XP. Nothing is locked; "Up next" is a highlight only. Profile-related lessons keep the "Related to your answer" tag inside their track.
- Badges: First lesson and Track finished only. A "Passed first try" badge is not offered because first-try is not stored.
- Level thresholds in the mockups match the shipped ladder: Sprout 0, Seedling 20, Sapling 60, Young tree 105, Money tree 135 XP.
- Default tab: You, always, for new and returning users. A `?tab=` query value wins. Returning mid-course users are not switched automatically; the resume card is one click from the default. Rationale: a tab that changes by itself is surprising and breaks the user's mental map.
- URL state: `/dashboard/learn?tab=you|money-foundations|taxes-and-programs`. Tab clicks update the query with replace, not push, so Back leaves Learn instead of stepping through tabs. Unknown or missing value opens You. `/dashboard/learn?tab=you#about-you` scrolls to About you. A lesson page's back link returns to `/dashboard/learn?tab=<its track>`. Selected tab is not stored in `sessionStorage` or anywhere else.
- Accessibility: ARIA tabs pattern. `role=tablist` with a label, `role=tab` buttons with `aria-selected` and `aria-controls`, `role=tabpanel` with `aria-labelledby` and `tabindex=0`. Roving tabindex; Left and Right wrap, Home and End jump; activation is automatic on focus. Visible focus ring. Progress rings are decorative; each tab exposes "n of m completed" as text. Tab labels are real text, never icon-only.
- Mobile at 390: same strip, each tab at least 56px tall and 96px wide, sideways scroll if text is enlarged, selected tab scrolled into view. No bottom bar, consistent with the dashboard mobile rules. Cards go single column.
- Motion: ring fill, XP bar fill, and a single scale-in when the level changes. All off under `prefers-reduced-motion`. Level-up shows once per change and never loops.
- States: new user, loading, load error, failed save, and all complete (Money tree) per `states.html`. Tab labels render from static content during loading; only counts, completion marks, and XP wait. A progress load error shows one retry alert on the You tab and never blocks reading.
- Direction chosen: classic tabs with rings (A). A garden or path metaphor (B) was rejected for Phase 1: it adds custom navigation and an accessibility cost for the same content, and it leans toward the game feel the banned patterns avoid. It can return in Phase 2 as skin on the same data.
- Content, backend, and routes are unchanged; this section is layout only.

"Your numbers" panel (financial data read: HUMAN GATE, APPROVED for the three endpoints below; last build step)
Built from data the Overview and Budgets tabs already fetch, plus the user-typed income. Computed in the browser; never sent to the server or Claude. Exact reads for approval:
- `GET /api/budgets` (`BudgetSummary`): `month`, `unbudgeted_spent`, per line `category_primary`, `monthly_limit`, `spent`.
- `GET /api/insights/trends` (`InsightTrends`): `months[].month`, `months[].total`, `months[].categories[].category_primary` and `total`.
- `GET /api/accounts`: `type` and `balance_current` (depository only), for runway in months.
- Needs/wants mapping is a static frontend table. 50/30/20 targets use the income band midpoint and are labeled "approximate"; without income or linked data the panel shows labeled sample figures and the income CTA. Own loading and error states. The panel lives on the You tab; its fetches start only when the You tab mounts.

Banned patterns
No reward for spending or linking accounts; no XP tied to Plaid data; no streaks in Phase 1; no loss-framing, urgency, timers, or fake scarcity; no push notifications; no leaderboards or balance comparison; no upsell; progress deletable.

## Non-goals
- No tax calculation, filing, or advice; no product recommendations; US federal only.
- No Claude calls, no new Plaid or transaction reads, no new dependency, no localStorage progress.
- No social features, notifications, streaks, or mascot customization.

## Acceptance criteria
1. Given a signed-in user, when `/dashboard` renders, then a "Learn" sub-tab links to `/dashboard/learn` with correct `aria-current` (test).
2. Given no linked accounts, every lesson, quiz, and calculator works and the panel shows sample figures.
3. Given exactly 10 lessons in two tracks with the titles above, the catalog test passes and each has 3 quiz questions.
4. Given a passed quiz, `PUT /api/learn/progress/{lesson_id}` is called once, XP rises by the fixed value, and repeating adds none.
5. Given a failed save, completion rolls back and an error message shows.
6. Given a reload or second device, completed lessons and level match server state; loading and error states render.
7. Given XP crossing each threshold, the level name and sprout icon update, ending at Money tree (unit test per level).
8. Given a new user, sign-up asks for no income, children, or loan information; the Learn tab shows the three CTAs.
9. Given the user saves income, children, or loans, only `/api/learn/profile` is called; each field can be edited, cleared, and removed; skipping leaves the field null and Learn fully usable.
10. Given `has_children` true, Trump account lessons sort first; otherwise they do not. No copy states eligibility.
11. Given income is set, the panel's 50/30/20 targets equal hand-computed fixtures from each band midpoint and are labeled "approximate"; without it, sample figures and the CTA show.
12. Go: migration 006 applies twice; repository tests cover idempotent complete, per-user isolation, reset, profile upsert, partial update, null clear, delete, cascade; handler tests cover 401, invalid lesson ID 400, count cap, unknown income band 400; logs contain no profile values.
13. `backend/openapi.yaml` documents every route and schema; `README.md` mentions them.
14. Panel calls only `/api/budgets`, `/api/insights/trends`, `/api/accounts`; split and runway functions match fixtures including zero spend; calculators reject zero or negative input.
15. Freshness test fails on a lesson older than 120 days or a lesson or fact not stamped taxYear 2026 or a fact missing `taxYear` or `sourceUrl`; changing a Trump account KeyFact changes rendered text; every lesson shows the disclaimer and stamp; no figure appears outside `facts`.
16. Copy check: no em-dashes, sentence case headers, no banned patterns.
17. Repo checks pass (`go build`, `gofmt -l`, `go vet`, `go test`, `npm run lint`, `npx tsc -b`, `npm test`, `npm run build`); coverage in touched areas does not drop; no `fetch`, `axios.create`, `localStorage`, or `console.log` added.
18. Given `/dashboard/learn` with no query, the You tab is selected for a new user and for a user with progress; the strip has exactly three tabs named "You", "Money foundations", "Taxes and programs" (test).
19. Given `?tab=taxes-and-programs`, that tab is selected on load; given an unknown value, You is selected; clicking a tab updates `?tab=` via replace (history length unchanged) (test).
20. Given focus on a tab, Right, Left, Home, End move focus and selection with wrap; only the selected tab has `tabindex=0`; each tab has `aria-controls` pointing to a panel with `aria-labelledby`; only the selected panel is visible (test).
21. Given 4 of 6 lessons done, the Money foundations tab exposes the text "4 of 6 completed"; counts match `LearnContext` for each track.
22. Given any lesson page, its back link goes to `/dashboard/learn?tab=<track slug>`; given `?tab=you#about-you`, the About you section is in view.
23. Given the You tab with an incomplete lesson, a resume card links to the first incomplete lesson in content order; for a new user it reads "Start first lesson"; with all 10 done it is replaced by the Money tree state with no pressure copy.
24. Given `prefers-reduced-motion: reduce`, ring, bar, and level-up animations do not run (test on the class or media query).
25. Given a progress load failure, the tab strip and every lesson card still render, one retry alert shows, and cards stay openable.
26. At 390 width (Playwright), all three tabs are reachable, no page-level horizontal scroll, and each tab is at least 44px tall.

## Risks
- Human gates: migration 006 (progress plus profile including income band) is APPROVED; the financial data read for the panel is APPROVED for the three listed endpoints only and is the last build step. Stored income is sensitive financial data under the CLAUDE.md gate, reduced by using a band. No dependency, auth, env var, or deploy change planned. The tab layout touches none of these.
- Profile data (income, children, loans) is sensitive even self-declared: nullable, deletable, not logged, not sent to Claude.
- Tax accuracy with no professional review: wrong or stale content can harm users. Mitigated by disclaimer, stamps, KeyFact-only figures, primary-source-only facts, and the freshness test; not eliminated.
- Trump account facts were seen only via secondary coverage and IRS FAQ snippets; every published fact must be re-confirmed on irs.gov. The program name is politically charged; use the official IRS term neutrally.
- Optimistic UI desync if saves fail; covered by rollback criterion.
- Hidden content: lessons in non-selected tabs are not visible at first. Mitigated by tab counts and rings, the resume card, and "Picked for you" on the default tab.

## Open questions
- Who owns the January fact review and the Plaid category to needs/wants mapping?
- Confirm on irs.gov (network allowlist needed): seed amount and eligibility years, $5,000 limit, Form 4547, and the figures cited in lessons 9 and 10 for the current tax year.
- Which deductions and credits does lesson 10 cover? Proposed: standard vs itemized, saver's credit, student loan interest; confirm against IRS pages.
- Level XP thresholds: mockups use the shipped values (0, 20, 60, 105, 135 XP); the ten lessons total 150 XP.
- Should "About you" ever move out of the You tab into a small drawer once all three questions are answered? Proposed: keep it inline and collapsed to one line each; revisit after use.
- Tab slugs ("money-foundations", "taxes-and-programs") must derive from `track.id`; confirm hyphenated slugs are acceptable.
