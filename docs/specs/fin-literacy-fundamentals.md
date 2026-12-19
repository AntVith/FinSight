# Spec: Financial literacy, core fundamentals and young-adult track

- Slug: fin-literacy-fundamentals
- Status: draft

## Problem
FinSight shows users what they spent but never explains why a money habit works or which account or asset fits a goal. Users with small balances and young adults see little value in a dashboard that mostly reports small numbers. A Financial literacy tab can teach fundamentals and tie each lesson to numbers the app already displays. This is lens 2 of 3 (core fundamentals, young adults); tax and Trump-account content belongs to another lens.

## User value
- New or low-balance users learn the basics in minutes, with no jargon, and act on them.
- Existing users get a reason to return and see their own spending explained.
- Young adults get a product that is useful at $200, not only at $20,000.

## Scope
Curriculum: 5 tracks, 4 to 6 lessons each, bundled as static content in the frontend (no CMS, no backend in v1). Each lesson is 3 to 5 minutes, one concept, one "try it" element.
1. Everyday banking: debit vs credit cards, checking vs savings, HYSA, CDs, overdraft and fees.
2. Credit: how scores work, utilization, payment history, building credit with no history, reading a statement.
3. Budgeting and safety nets: 50/30/20, zero-based, pay-yourself-first, emergency fund sizing.
4. Growing money: compound interest, stocks, ETFs, index funds, bonds, cash, real estate, brokerage vs IRA/401k/Roth, risk and time horizon.
5. Protect and pay down: scams and phishing, account security basics, debt payoff (avalanche vs snowball).

Lesson formats:
- Short read with a one-line takeaway.
- Interactive calculator (Recharts): compound growth, emergency-fund target, debt payoff timeline, 50/30/20 split.
- 3 to 5 question quiz with instant explanation of each answer.
- Progress (lessons done, track badges) kept per user in the browser for v1.

Links to the user's own data (v1, no new reads): lessons show a "Your numbers" panel built only from data the Overview and Budgets tabs already fetch (spend by category, account balances, budget status). Examples: spending grouped into needs, wants, and savings beside the 50/30/20 targets; cash balance divided by monthly spend gives months of runway for the emergency fund lesson. The panel is optional; every lesson works with sample figures when the user has no linked data.

Low-balance and young-adult handling:
- "Start small" framing: emergency fund first milestone is $100, then one week of spend, then one month.
- Calculators default to small inputs ($25 per month) and show what that becomes.
- No product pitches, no product names, no "invest more" nudges.
- Track order adapts: users with a balance under a threshold see Everyday banking and Budgeting first (threshold in Open questions).

## Creative ideas (each optional, ranked by value for cost)
1. "Your numbers" runway meter: a single bar showing how many days of spending the linked cash covers, with the next milestone.
2. Quick wins checklist: 8 one-tap actions (turn on fraud alerts, set a savings auto-transfer, check a credit report) that tick off and feed streaks.
3. "What would you do" scenario cards: short choices (a $400 surprise bill, a first credit offer) with consequences explained.
4. Level icon: a plain badge that grows by track completion; no leaderboards, no money rewards.
5. Jargon hover cards: any defined term (APR, ETF) in the app, including Overview, opens a one-line definition linking to its lesson.

## Non-goals
- No personalized investment, tax, or legal advice; no product recommendations.
- No Claude-generated lesson content or new Claude calls in v1.
- No backend, migration, or API changes in v1; no server-side progress.
- No new reads of financial data, no Plaid changes.
- No leaderboards or sharing.

## Acceptance criteria
1. A "Financial literacy" tab appears in the dashboard navigation and routes to a new view in `src/views/`; `cd frontend && npx tsc -b && npm run lint && npm run build` pass.
2. The tab lists 5 tracks, each with at least 4 lessons; opening a lesson shows the read, takeaway, and a quiz (Testing Library test per track list and per lesson render, fake content only).
3. Quiz: selecting an answer shows correct or incorrect plus an explanation; the score is shown at the end. Unit tested for scoring logic.
4. Compound growth, emergency fund, debt payoff, and 50/30/20 calculators return values matching hand-computed fixtures (pure-function Vitest tests, including zero and negative input rejection) and render a Recharts chart.
5. Marking a lesson complete persists across reloads and updates track progress; clearing browser storage resets it. Progress storage never uses the auth token store and holds no financial data.
6. "Your numbers" panel renders from existing API responses via `src/api/client.ts` only; with no linked data it shows the sample-figures state, with loading and error states tested.
7. Grep check: the feature adds no `fetch`, no `axios.create`, no `localStorage` of auth values, no `console.log`.
8. Copy check: no em-dashes, sentence case headers, no product or brand names, every lesson carries an "educational, not advice" line.
9. Manual: with `go run ./cmd/seeddemo`, a user sees the runway meter and 50/30/20 panel; a fresh user sees sample figures; a keyboard-only user can finish a quiz.

## Risks
- Human gates: none for static v1. Gated if later scope adds: migration for server-side progress; any new endpoint reading financial data (explicit approval under the Plaid and financial-data rule); a charting or content dependency (package.json).
- "Your numbers" must reuse existing responses; a new read or query turns it into a gated change.
- Compliance: content that reads as advice. Needs fixed disclaimer and a review pass on every lesson.
- Content accuracy and staleness (rates, limits); avoid dated figures or label them with a year.
- Overlap with free content (Khan Academy, NerdWallet, bank sites); value depends on the data link and calculators.
- Maintenance: about 25 lessons is real writing effort, and every lesson needs review.

## Open questions
- Is progress browser-local acceptable, or must it sync across devices (needs a migration, human gate)?
- Low-balance threshold for adapting track order, or should the user pick a "I am new to money" mode instead?
- Who writes and reviews the lesson copy, and is a legal disclaimer needed beyond one line?
- Should the "Your numbers" 50/30/20 mapping use Plaid categories as needs, wants, savings, and who owns that mapping? It may need a code lookup by `researcher`.
- Do we ship all 5 tracks, or start with Budgeting and Credit only to test engagement?
- Gamification limit: is a badge icon enough, or do streaks and quick wins belong in v1?
