# Spec: Learn tab (financial literacy)

- Slug: financial-literacy-tab
- Status: draft, pending human approval of two gates (migration, financial data read)
- Supersedes: fin-literacy-tax-programs, fin-literacy-fundamentals, fin-literacy-gamification-architecture

## Problem
FinSight shows where money went but never teaches what to do with it. Users with small balances and young adults get little from a dashboard of small numbers, and everyday tax moves and new programs (Trump accounts) go unused because people do not know they exist. There is no per-user learning state in the backend today (migrations 001 to 005 cover users, auth, accounts, budgets, insight history).

## User value
- Short lessons on tax basics, programs, accounts, assets, cards, security, and budgeting, usable at $200 or $20,000.
- Lessons tied to the user's own numbers (spending vs 50/30/20, months of runway) so the tab is a reason to return.
- Progress that follows the user across devices, shown as a level icon. Mastery only, never spending.

## Phases
- Phase 1 (this spec): static typed content, server-synced progress, optional self-declared profile, "your numbers" panel, level icon.
- Phase 2 (separate spec later): Claude-personalized lessons in a goroutine with `context.WithTimeout`, prompts carrying no PII, cached, cost cap. Needs its own gate approvals.

## Scope (Phase 1)
Tab and content
- Tab name: "Learn" (recommended: short, fits `DashboardSubNav`, not tax-only). Route `/dashboard/learn`, lesson route `/dashboard/learn/:lessonId`. Usable with no linked accounts.
- Content is static TypeScript modules in `src/content/`, types in `src/types/index.ts`, no new dependency. Lesson: id, title, 150 to 300 word body, 3 question quiz with explanations, track, `taxYear` and `lastReviewed` (tax lessons), sources, fixed XP.
- Launch tracks: Everyday banking and cards; Credit; Budgeting and safety nets (50/30/20, emergency fund); Growing money (account and asset types); Protect and pay down (scams, security, debt payoff); Tax and programs (about 8 lessons: standard vs itemized, credits vs deductions, EITC, saver's credit, retirement and HSA, student loan interest, basic side-income write-offs, Trump accounts). Ship fewer tracks first if copy review is the bottleneck (see Open questions).
- Calculators as pure functions plus Recharts: compound growth, emergency-fund target, debt payoff, 50/30/20 split. Defaults are small ($25 per month).
- Every lesson carries "General education, not tax or financial advice" and no product or brand names.

Tax-figure freshness
- All dated figures live in one `facts` module as `KeyFact { label, value, taxYear, sourceUrl }`; lesson prose renders from facts, never hardcodes numbers.
- Each tax lesson shows "Tax year X, reviewed <date>" and a source link. A test fails if any tax lesson is over 120 days old or any fact lacks `taxYear` or `sourceUrl`. Review each January after the IRS inflation release and on new law.

Server-side state (migration: HUMAN GATE, pending approval)
- New table(s) in schema `finsight`, append-only idempotent migration `006`: completed lessons (`user_id`, `lesson_id`, `completed_at`, unique per user and lesson, `ON DELETE CASCADE`) and an optional profile row (`user_id` primary key, nullable `has_children`, nullable `has_student_loans`, `updated_at`). Nothing else is stored.
- XP, level, and badges are derived on the client from completed lesson IDs and the content table; not stored. A quiz pass marks the lesson complete; scores are not stored.
- Profile flags are self-declared only, never inferred from Plaid or transactions, and fully deletable.
- Repository in `backend/db/repository/` (context first, schema-qualified SQL, wrapped errors); handlers in `backend/api/`.
- Routes, all inside the `authService.BearerMiddleware` group in `backend/api/http.go`: `GET /api/learn/progress` (completed lessons plus profile), `PUT /api/learn/progress/{lesson_id}` (idempotent complete), `DELETE /api/learn/progress` (reset), `PUT /api/learn/profile`, `DELETE /api/learn/profile`. The server validates lesson ID format and length and caps the count per user; it does not know the content catalog. `backend/openapi.yaml` and `README.md` are updated in the same change.

Frontend behavior
- A `LearnContext` (`useState` + `useContext`) loads progress via `src/api/client.ts` only. Completion is optimistic and rolls back with an error message on failure. Loading and error states for the tab; a failed save never blocks reading a lesson.
- Level icon: a plain SVG that grows over 5 levels from cumulative XP, shown in the Learn tab and `AccountMenu`. Badges only for learning milestones (first lesson, track finished, quiz passed first try).
- Profile ("About you", optional): reorders and highlights lessons (for example Trump accounts first when has_children is set). It never states eligibility. A "Delete my answers" control calls the delete route.

"Your numbers" panel (financial data read: HUMAN GATE, pending approval)
Built only from data the Overview and Budgets tabs already fetch through existing endpoints; no new endpoint, query, or Plaid change. Computed in the browser, never sent to the server, never sent to Claude. Exact use for approval:
- `GET /api/budgets` (`BudgetSummary`): `month`, `unbudgeted_spent`, and per line `category_primary`, `monthly_limit`, `spent`. Used for needs, wants, and other spend beside 50/30/20 targets.
- `GET /api/insights/trends` (`InsightTrends`): `months[].month`, `months[].total`, `months[].categories[].category_primary` and `total`. Used for average monthly spend.
- `GET /api/accounts`: `type` and `balance_current` (depository accounts only). Used for runway in months (cash balance divided by average monthly spend).
- Category-to-needs/wants mapping is a static table in the frontend, formatted with `formatCategoryName` for display. With no linked data the panel shows labeled sample figures. Panel has its own loading and error states.

Banned patterns (written product rule)
No reward for spending or linking accounts; no XP tied to Plaid data; no streaks or streak-shaming in Phase 1; no loss-framing, urgency, countdown timers, or fake scarcity; no push notifications; no leaderboards or balance comparison; no upsell; progress is deletable by the user.

## Non-goals
- No tax calculation, filing, or advice; no product recommendations; US federal only.
- No Claude calls, no new Plaid or transaction reads, no new dependency, no localStorage progress.
- No social features, notifications, streaks, or mascot customization in Phase 1.

## Acceptance criteria
1. Given a signed-in user, when `/dashboard` renders, then a "Learn" sub-tab links to `/dashboard/learn` with correct `aria-current` (DashboardSubNav test).
2. Given no linked accounts, when opening Learn, then every lesson, quiz, and calculator works and the panel shows sample figures.
3. Given a passed quiz, when the user finishes, then `PUT /api/learn/progress/{lesson_id}` is called once, XP rises by the lesson's fixed value, and repeating adds no XP (Vitest with mocked client).
4. Given a failed save, when completion was applied optimistically, then it rolls back and an error message shows (test).
5. Given a reload or second device, when progress loads, then completed lessons and level match the server state; loading and error states render (test).
6. Given XP crossing each level threshold, then the icon level updates (unit test per threshold).
7. Go: migration 006 applies twice without error; repository tests cover idempotent complete, per-user isolation, reset, profile upsert and delete, cascade on user delete; handler tests cover 401 without bearer, invalid lesson ID 400, count cap.
8. `backend/openapi.yaml` documents every new route and schema; `README.md` mentions the new routes.
9. Given the profile has_children set, then Trump account and child lessons sort first; unset, they do not; the profile calls only `/api/learn/profile` (test).
10. Given "Delete my answers", then the profile row is removed and the sort order resets (test and repository test).
11. Panel calls only `/api/budgets`, `/api/insights/trends`, `/api/accounts` (mock asserts no other call); pure functions for 50/30/20 split and runway match hand-computed fixtures including zero spend.
12. Calculator functions match hand-computed fixtures and reject zero or negative input.
13. Freshness test fails on a tax lesson older than 120 days or a fact missing `taxYear` or `sourceUrl`; changing a Trump account KeyFact changes the rendered text.
14. Copy check: no em-dashes, sentence case headers, disclaimer on every lesson, none of the banned patterns.
15. Repo checks pass: `go build`, `gofmt -l`, `go vet`, `go test`, `npm run lint`, `npx tsc -b`, `npm test`, `npm run build`; coverage in touched areas does not drop; no `fetch`, `axios.create`, `localStorage`, or `console.log` added.

## Kept and dropped from the proposals
- Tax lens kept: KeyFacts, freshness test, disclaimer, self-declared profile, topic list. Dropped: browser-stored profile, "what could I claim" quiz, growth slider (later), checklist reminders.
- Fundamentals lens kept: tracks, calculators, "your numbers" panel, small-balance framing. Dropped: balance-threshold track ordering, quick-wins checklist, scenario cards, jargon hover (later).
- Gamification lens kept: derived XP, 5 levels, milestone badges, banned list, static content, phasing. Dropped: localStorage Phase 0, weekly streaks and rest week (later), mascot customization, Myth or fact card.

## Risks
- Human gates: migration 006 (`backend/db/migrations/`) and reading financial data for the panel (CLAUDE.md financial data gate). Both need explicit approval before implementation. No dependency, auth, env var, or deploy config change is planned. Phase 2 will need further gates (prompt flags, cost cap env var, possibly a migration).
- Profile flags (children, student loans) are sensitive even self-declared: minimal, nullable, deletable, not logged.
- Tax accuracy and liability: wrong figures harm users. Needs a named reviewer and the freshness test. Content staleness is the ongoing cost.
- Trump account facts verified only via secondary coverage plus IRS FAQ search snippets (seed for births 2025 to 2028, $5,000 limit, Form 4547). Withdrawal, age-18, investment, and election deadline rules are UNVERIFIED; do not publish until confirmed on irs.gov. The program name is politically charged; use the official IRS term neutrally.
- Optimistic UI desync if saves fail silently; covered by rollback criterion.
- Writing about 30 lessons is real effort; scope may need to shrink.

## Open questions
- Who writes and reviews lesson copy, and is a CPA or legal check required before launch?
- Does the 50/30/20 panel have an income figure? No existing endpoint was confirmed to expose income; researcher should check whether `InsightTrends` or transactions responses give it, otherwise use budget limits or a user-typed income.
- Who owns the Plaid category to needs/wants mapping?
- Launch with all 6 tracks or start with Budgeting, Credit, and Tax and programs?
- Confirm on irs.gov (network allowlist needed): Trump account withdrawal and age-18 rules, seed deadline, saver's credit and HSA 2026 figures.
- Level icon style: coin-sprout or a user-picked avatar? Needs design input.
