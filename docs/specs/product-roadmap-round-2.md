# Spec: Product roadmap, round 2

- Slug: product-roadmap-round-2
- Status: draft
- Branch: agent/product-roadmap-2, base a761e2c (origin/dev)
- Supersedes: `product-roadmap-options.md` (stale: budgets, history, trends and Learn have since shipped)

## Problem
FinSight now has real depth (budgets, trends, Learn, settings), but little of it pulls the user back on a schedule, and the Claude insight is still a report, not a loop. This is an assessment and a ranked list of 5 candidates, not a feature spec. Each pick needs its own spec before engineering. No code changes.

## Current state (from code and specs on dev)
- Core: auth, Plaid sandbox link and sync, accounts, net worth card, transactions table with filters, spending charts, top merchants, money-flow ribbon. Demo seed lane.
- Budgets: per-category monthly limits (`/api/budgets`, migration 004), Budgets tab, over-budget alerts.
- Insights: appended runs with period, 12-run retention (migration 005), `/api/insights/history`, `/api/insights/trends`, trend chart and history list, SQL totals via `repository.MonthlyCategorySpend` (`backend/db/repository/spend.go`).
- Overview: redesigned KPI strip, `CheckInCard` ("since your last visit": new spending, budgets, net worth change; baseline from `useLastVisit`, held on the client), `YourNumbersPanel` (needs, wants, savings split and runway months).
- Learn: stages, lessons, quizzes, levels, calculators, "You" tab using real numbers (`useLearnNumbers`), progress synced (`/api/learn/*`, migration 006). Streaks were specced as opt-in weekly with rest weeks but are not built (only a test mentions them).
- Account area: profile, banks, appearance, privacy consents, security; signup captures profile and consents (migration 007).
- Tests: 759 frontend tests passing per PR ledgers. Backend repository tests need a test DB.
- Still missing: recurring or subscription view, goals, any scheduled or outbound touchpoint, unlink or delete account, anything that acts on an insight.

## In-flight PRs (all into dev; read via GitHub page, REST was not available to me)
- #39 account page theme and Save button: 13 files, +605 -32; view and visual-test changes plus `account-polish.md` spec and mockups. Low risk, no gates. Large for a "fix"; the docs and mockups could be split.
- #40 keep signed-in state on marketing pages: Navbar and LandingCta only, +73 -5. Overlaps #42 in `Navbar.tsx`; expect a merge conflict, merge one then rebase the other.
- #41 list every stored insight run, surface failed generation: backend repository query and handler, `InsightHistoryList`, Dashboard polling-timeout message. Repository test was not run (no test DB), so rely on CI. Failure remains log-only with no status endpoint; candidate 3 would want a real run status.
- #42 logo links to dashboard when signed in: Navbar, 3 files, +50 -3. Makes #40's "keep landing reachable" choice consistent. No gates.
- None of the four touch migrations, dependencies, auth or Plaid. They are cleanup, not features, so they do not compete with the list below.
- `recurring-charges.md` is approved and unbuilt. It is folded in as candidate 1 below.

## Ranked candidates (TOP 3 marked)

### 1. TOP 3: Subscriptions card with change alerts (size S to M)
Value: "you pay about $X a month across N recurring charges" is tangible with zero user input. Stickiness: each visit can show a new thing: "new recurring charge detected" or "this one went up 12 percent". That is a reason to open the app that is not "check a chart".
Builds on: approved `recurring-charges.md` (pure function in `backend/internal/`, `GET /api/recurring`, computed on read), `CheckInCard` (add one clause), shared exclusion rules in `spend.go`.
Work: backend detection plus handler plus tests (M-); Subscriptions component, types, client call (S); seed more repeating merchants in `cmd/seeddemo` (S, user already approved). Change alerts v1.1: compare current typical amount with the amount 2 cycles ago, still no persistence.
Gates: financial-data read approval (already noted in that spec). No migration, dependency, Plaid change or env var.
Pushback: "cancel it for me" is the glamorous follow-up; do not build it. Keep read-only.

### 2. TOP 3: Savings goals with projected date (size M)
Value: budgets say what not to spend; goals give a positive reason to save (emergency fund, trip, debt payoff). Stickiness: a progress ring that moves, a projected finish date that changes with behavior, and milestone moments at 25, 50, 75, 100 percent.
Builds on: `ProgressRing`, `YourNumbersPanel` runway math, Budgets patterns (repository, handlers, form, card), Learn "You" tab (an emergency fund lesson can open the goal form prefilled with the user's target months).
Work: migration `finsight.goals` (user, name, target, optional target date, manual contributions or a linked account); repository, `GET/PUT/DELETE /api/goals`, openapi, README; Goals card on Overview plus a form (reuse `BudgetForm` pattern); projection from average monthly savings via the shared monthly aggregation.
Gates: migration (human), financial-data approval. No dependency or env var.
Decision needed: progress by manual "I put $X in" entries (simple, honest) or derived from a linked account balance (more magic, more Plaid-adjacent reads, more ways to be wrong). Recommend manual first.

### 3. TOP 3: Insight to action loop (size M)
Value: today Claude gives 3 recommendations and the user can do nothing with them. Make each recommendation actionable: "Set a $150 dining budget" creates the budget in one tap; the next insight run reports whether the user followed through ("dining fell 18 percent since you set that").
Stickiness: a closed loop. Advice, action, result, next advice. This is what makes the AI feel personal rather than generic and gives a reason to come back after the next sync.
Builds on: insight history (appended runs, periods), budgets API, SQL totals, #41 (real run status fixes the "did it fail?" blind spot, do it first).
Work: structured recommendation schema from Claude (category, suggested limit, rationale) with server-side validation, never trusting model numbers; "Apply" button calling the existing budgets PUT; store the applied action (migration: `finsight.insight_actions`) or, for a no-migration v1, only prefill the budget form and skip the follow-up; follow-up sentence generated from SQL deltas in the next prompt; run status field.
Gates: migration for the full version (human), financial-data approval, Claude prompt change (prompts carry transaction-derived data, logs must stay clean). No dependency.
Pushback: a suggested limit from the model is advice-shaped. Compute the suggestion in SQL (for example 3-month median) and let the model only explain it; label as a suggestion, not financial advice.

### 4. Weekly rhythm: recap and opt-in check-in streak (size S to M)
Value: a predictable weekly ritual: "Your week: spent $X, 2 budgets on track, 1 new subscription". Stickiness: weekly habit loop with a visible streak of weeks checked in.
Builds on: `CheckInCard` and `checkIn.ts` (already compute "since last visit"), Learn streak design (weekly, opt-in, rest week, no loss framing).
Work: weekly summary derived on the client from existing data (S, no backend); streak persisted server-side so it survives devices (migration for last check-in and streak fields, or reuse the Learn profile row, M).
Gates: migration only if persisted. No dependency.
Pushback: this is weaker than it looks. The Learn spec bans linking XP or streaks to Plaid data. Streak must count check-ins only, never "stayed under budget", or it rewards anxiety and gaming. Without an outbound channel (email or push needs a provider, env vars and real addresses, which clashes with the sandbox no-PII stance) it only works for users who already return, so it amplifies stickiness rather than creating it. Rank below 1 to 3.

### 5. Bolder: "Ask FinSight" grounded Q&A (size L)
Value: type "why was March so high?" or "can I afford a $400 trip?" and get an answer grounded in the user's own numbers. This is the clearest differentiator from a dashboard.
Builds on: SQL aggregation, budgets, trends, recurring (needs candidate 1), insight pipeline (goroutine, timeout, polling).
Work: a fixed set of server-side "fact tools" (monthly totals, category deltas, recurring list, budget status) assembled into a compact context; one Claude call per question, async with polling; a rate limit and daily cap per user; chat UI with loading, error, and empty states; question log only as counts, never text.
Gates: Claude prompts with user financial data (financial-data approval), a cost cap env var (human), likely a migration if conversations are stored (skip in v1), no dependency.
Pushback: open chat is the most expensive and riskiest option: cost, hallucinated arithmetic, prompt injection from merchant names, and PII in prompts. Start with 6 to 8 canned questions answered from precomputed facts, then widen. Do it last.

Not recommended now: shareable "wins" cards (sharing financial data is the wrong default; a percent-only card is possible later), CSV import (declined), email digests (provider, env vars, real addresses).

## Sequencing
1. Merge #40, #42, #41, #39 (human), resolve the Navbar overlap. #41 first among features' prerequisites.
2. Candidate 1 (spec exists, no gates beyond financial-data approval), including seed extensions.
3. Candidate 2 (goals) and candidate 3 (action loop) share one migration approval batch; goals first, since the action loop can also create goals.
4. Candidate 4 after 1 to 3 give the recap something to say. Candidate 5 last, built on the facts from 1 to 3.

## Risks and grey areas
- Every candidate reads financial data and needs explicit approval under CLAUDE.md. 2 and 3 need migrations; 5 needs an env var for a cost cap.
- Sandbox data is thin: goals, subscriptions and follow-up deltas all demo poorly without richer seeds (through `cmd/seeddemo` only).
- Gamification drift: the written banned list in the Learn spec should govern any streak or milestone copy.
- Model-generated numbers must never reach the UI unvalidated; compute in SQL, explain with the model.
- Effort estimates come from reading code and specs, not a spike. I could not run `gh` or spawn `researcher` (no Bash or delegation tool), so PR details come from GitHub pages and may omit review comments or CI status.

## Non-goals
- No implementation, migrations or code changes in this round.
- No real money, banks or PII.

## Acceptance criteria
1. This file ranks exactly 5 candidates with 3 marked TOP 3.
2. Each candidate lists value, stickiness mechanism, existing code it builds on, size and work items, and human gates.
3. The human picks which candidates become full specs; none start before that decision.

## Open questions
- Goals: manual contributions or derived from a linked account balance?
- Insight action loop: ship the prefill-only v1 (no migration) or the full tracked version?
- Is any outbound channel (email) acceptable in a sandbox, or is the weekly rhythm in-app only?
- Should the Learn banned list be promoted to a written product rule in CLAUDE.md or a doc?
- Is a spend cap for any new Claude feature acceptable as a new env var?
