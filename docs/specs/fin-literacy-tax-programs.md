# Spec: Financial literacy tab, lens 1: tax and government programs

- Slug: fin-literacy-tax-programs
- Status: draft (proposal; one of three lenses, to be merged by the CEO)

## Problem
FinSight explains where money went but never teaches what the user could do with it. Many everyday tax benefits (saver's credit, EITC, HSA, student loan interest) and new programs (Trump accounts) go unused because people do not know they exist. A literacy tab on tax and government programs could close that gap, but tax content is only worth shipping if it is accurate, dated, and clearly not advice.

## User value
- Everyday filers and young adults learn the handful of tax moves that matter, in under 2 minutes each.
- Parents learn what a Trump account is and whether their child qualifies.
- Returning reason: a tax-year checklist and a "what could I claim" quiz are seasonal and reusable.

## Verified facts (as of 2026-12-18; WebSearch only, irs.gov was not fetchable from this session)
- Trump accounts (section 530A): created by the July 4, 2025 reconciliation law. Contributions opened July 4, 2026 (CBS, Scripps, Paylocity coverage). Source: https://www.irs.gov/faqs/trump-accounts-frequently-asked-questions
- Federal $1,000 pilot deposit: US citizens born 2025 through 2028 with a valid SSN; elected on IRS Form 4547 (Trump Accounts app, website, or IRS Individual Online Account). Children born earlier can have an account but get no seed. Source: IRS FAQ above; https://www.irs.gov/instructions/i4547
- Annual contribution limit: $5,000 combined from non-exempt sources in 2026, inflation indexed after 2027. The $1,000 seed and qualified charity or government contributions sit outside it. Employer contributions up to $2,500 per employee count toward the $5,000. Sources: Axios 2026-01-02, DLA Piper 2026-03.
- IRS reported over 4 million children signed up and over 1 million seed elections as of 2026-03-31. Source: https://www.irs.gov/newsroom/4-million-children-have-been-signed-up-for-trump-accounts-with-1-million-claiming-the-1000-pilot-program-contribution
- 2026 standard deduction: $16,100 single, $32,200 joint, $24,150 head of household; max EITC $8,231 (3+ children). Source: Rev. Proc. 2025-32 via https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill
- UNVERIFIED, must be confirmed on irs.gov before any copy ships: withdrawal and age-18 rules, investment restrictions, any seed election deadline, HSA 2026 limits ($4,400 self / $8,750 family claimed by one secondary source), saver's credit thresholds, student loan interest cap.

## Scope
- New "Learn" (working name) tab with a Tax and programs section; static, versioned content shipped in the frontend bundle, no backend in v1.
- Content model (typed in `src/types/index.ts`): `Lesson { id, title, summary, body, category, audience, taxYear, lastReviewed, sources[], keyFacts[] }`; `KeyFact { label, value, taxYear, sourceUrl }` so figures live in one data file, never in prose.
- Lesson formats: 90-second card (what, who qualifies, one action); "Do I qualify" checklist; glossary term; worked example with fake numbers.
- Launch topics (about 10): standard vs itemized; tax credits vs deductions; EITC; saver's credit; IRA/401(k) contribution deductions; HSA/FSA; student loan interest deduction; education credits; common write-offs for side income (explicitly basic); Trump accounts (what, seed, limit, how to open, family contributions, employer contributions).
- Personalization is self-declared only: a local "About me" panel (filing status, has children under 18 and birth year range, student loans, has employer plan, side income). Stored in `sessionStorage`-free component state or `localStorage` of non-sensitive flags only if the human approves (see Risks). It reorders and highlights lessons; it never claims eligibility.
- Freshness: each lesson shows "Tax year 2026, reviewed <date>" and a source link; a build-time test fails if any lesson is older than 120 days or any KeyFact lacks a source.
- Disclaimer banner on every lesson: "General education, not tax advice. Check irs.gov or a tax professional."

## Creative ideas
1. Tax-year checklist: dated cards (open HSA before year end, last day for IRA contributions, gather 1098-E) with a done state per user.
2. "What could I claim" quiz: 6 yes/no questions, output is a list of lessons to read, never a dollar estimate.
3. Trump account explainer with a fake-numbers growth slider ($1,000 seed plus chosen monthly amount, clearly labeled illustrative, no return promise).
4. Jargon decoder: tap any underlined term (AGI, credit, deduction) for a one-line popover.
5. Streak and badge icon for lessons read; local only, no leaderboard, no money tie-in.

## Non-goals
- No tax calculation, filing, or e-file; no advice tailored to income.
- No inference from Plaid data (no guessing children, income, or filing status) in v1.
- No new backend routes, tables, dependencies, or LLM-generated tax answers.
- No state tax content; US federal only.

## Acceptance criteria
1. Given the app, when a signed-in user opens the Learn tab, then Tax and programs lessons render from static data with no API call and no loading state needed (Vitest render test).
2. Every lesson displays tax year, last reviewed date, at least one source link, and the disclaimer (test iterates all lessons).
3. A freshness test fails when any lesson `lastReviewed` is more than 120 days before the test date or any KeyFact lacks `sourceUrl` and `taxYear`.
4. The Trump accounts lesson states seed eligibility (born 2025 through 2028, citizen, SSN, Form 4547) and the $5,000 limit from KeyFacts, not hardcoded prose; changing the KeyFact changes the rendered text (test).
5. Given the About me panel with "child under 18" set, when viewing the list, then Trump accounts and child-related lessons sort first; with it unset they do not; no Plaid or transaction endpoint is called (test with mocked client asserts zero calls).
6. The quiz returns only lesson links, never an amount or "you qualify" wording (test on output strings).
7. Copy has no em-dashes and uses sentence case headers (grep check in review).
8. `npm run lint`, `npx tsc -b`, `npm test`, `npm run build` pass; new components live in `src/components/<Name>/` and the view in `src/views/`.

## Risks
- Accuracy and liability: wrong tax figures harm users. Mitigate with KeyFacts, sources, review cadence (each January after the IRS inflation release, and on any new law), human owner for sign-off.
- Trump account rules were still being clarified by proposed regulations; withdrawal, investment, and deadline details are unverified here. Do not publish them until confirmed on irs.gov.
- Human gates: none in v1 as scoped. Gates triggered if scope grows: any use of Plaid or transaction data for personalization (explicit human approval, CLAUDE.md financial data gate); persisting profile server-side (migration gate); new dependencies (e.g. markdown renderer); route additions touching `vercel.json` rewrites only if config changes.
- Storing even self-declared flags (children, student loans) is sensitive; keep them in component state or ask the human before any persistence.
- Brand risk: the program name is politically charged; use the official IRS term "Trump Accounts" neutrally and only cite facts.
- Content staleness is the real ongoing cost; without an owner this tab decays within one tax year.

## Open questions
- Who owns yearly content review, and is a lawyer or CPA check required before launch?
- Persist About me answers (localStorage flags, server) or session-only? Needs human decision.
- Is a fully static v1 acceptable, or does the human want Claude-generated explanations (adds PII and accuracy risk)?
- Confirm on irs.gov (needs network allowlist for researcher): withdrawal rules, age-18 transition, seed election deadline, saver's credit and HSA 2026 figures.
- Tab name and gamification scope: badges only, or streaks and reminders (reminders need notifications, which do not exist)?
