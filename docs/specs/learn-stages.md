# Spec: Learn stages (more topics, a visible journey, age-aware suggestions)

- Slug: learn-stages
- Status: draft (needs human decisions listed under Open questions before build)
- Mockups: `docs/specs/mockups/learn-stages/` (see its README.md)
- Builds on: `docs/specs/financial-literacy-tab.md` (banned patterns, ARIA tabs, KeyFact model, About you) and `docs/specs/learn-ui-polish.md` (assumed already landed: lesson header, quiz results, hidden page h1). This spec does not re-specify either.
- Depends on: `docs/specs/signup-profile.md` (migration 007, `GET /api/profile` with `age_bracket` and `age_consent_personalization`) for the age tailoring part only.

## Problem
Learn ships 10 lessons and 150 XP, with five levels reached at 135 XP. A motivated user finishes everything in one or two sittings and then has nothing left to learn, and the catalog covers nothing about credit, debt, saving for goals, investing, insurance, or later life. Learn also has no sense of order: two tracks sit side by side as tabs, so a new user cannot see "where am I in a journey". Signup now knows each consenting user's age bracket, but Learn does not use it.

## User value
- More to learn, in a clear order: Stage 1 basics, Stage 2 taxes and programs, then credit, debt, goals and investing, and (later) protection and retirement.
- A user in their early twenties is pointed to paychecks and credit; a user over 64 is pointed to Social Security, Medicare, and estate basics, only if they agreed to personalization.
- Levels keep arriving at a steady pace across a catalog about 3.5 times larger, so the ladder stays rewarding without any pressure.

## Product recommendation (the research the human asked for)
Candidate topics, ranked by value to the largest number of users divided by risk of being wrong. XP is per lesson (15 plain, 20 when it carries IRS-confirmed figures or higher stakes).

| Rank | Candidate | For whom | Why it matters | Lessons / XP | Risk |
|---|---|---|---|---|---|
| 1 | Credit scores and reports | 18+, esp. 18 to 34 | Affects loans, rent, insurance; most people never read their report | 3 / 45 | Low. Evergreen, no figures. |
| 2 | First job and paycheck | 18 to 24, anyone changing jobs | Gross vs net, withholding, W-4; first real confusion | 2 / 35 | Low. W-4 and withholding figures are on irs.gov. |
| 3 | Debt and loan payoff (incl. student loans) | Anyone with debt; `has_student_loans` | Biggest drag on small budgets; payoff order is teachable and number-light | 4 / 70 | Medium. Loan program rules change often, so the lesson stays program-agnostic and points to the official site. |
| 4 | Saving for big goals and a first home | 25 to 44 | Turns the emergency fund habit into goals; sinking funds | 2 / 30 | Low. No figures. |
| 5 | Investing basics (risk, diversification, index funds, fees) | 25 to 64 | Most requested topic; main harm is jargon and fear | 2 / 30 | Medium. Must stay general, never "buy this". |
| 6 | Employer plans, 401(k) match, Traditional vs Roth IRA | 18 to 64 | Free money from a match; IRA basics | 2 / 40 | Medium. Limits are on irs.gov and change each year; KeyFacts with taxYear. |
| 7 | Insurance basics | 25 to 64 | Premium, deductible, why coverage exists | 4 / 60 | Medium. Evergreen vocabulary only; no product or coverage-amount advice. |
| 8 | Retirement income, Social Security timing, Medicare | 55+, esp. 65+ | High stakes and high confusion | 4 / 80 | High. Rules are complex and personal; wrong or stale content can cost real money. |
| 9 | Estate basics: wills, beneficiaries, power of attorney, trusts | 55+, parents | Beneficiary mistakes are common and expensive | 2 / 40 | High. Legal topic, varies by state. Vocabulary and "what to ask a professional" only. |
| 10 | Family and kids money | Parents | Teaching kids, kid accounts | not built as a stage | Overlaps Trump account lessons 7 and 8; fold one lesson into Stage 5 later if asked. |

Recommended new stages (stage 3 to 7), in journey order:

| Stage | Name | Lessons | XP | Phase | Cumulative XP |
|---|---|---|---|---|---|
| 1 | Money foundations (existing) | 6 | 80 | shipped | 80 |
| 2 | Taxes and programs (existing) | 4 | 70 | shipped | 150 |
| 3 | Paychecks and credit | 5 | 80 | A | 230 |
| 4 | Debt and student loans | 4 | 70 | A | 300 |
| 5 | Goals and investing | 6 | 100 | A | 400 |
| 6 | Protect what you have | 4 | 60 | B | 460 |
| 7 | Retirement and later life | 6 | 120 | B | 580 |

Lesson list (ids continue from 11; existing ids, order, and XP do not change, so saved progress stays valid):
- Stage 3: 11 Read your paycheck (15, KeyFacts: FICA rates); 12 Your W-4: what it does (20, irs.gov); 13 Credit reports and scores (15); 14 What moves a credit score (15); 15 Using a credit card well (15).
- Stage 4: 16 What borrowing really costs: APR (15); 17 Paying down debt: avalanche vs snowball (15, calculator); 18 Student loans: federal vs private basics (20, program-agnostic); 19 Student loan interest deduction and tax-time help (20, irs.gov).
- Stage 5: 20 Saving for a goal: sinking funds (15); 21 First home: costs beyond the price (15); 22 Investing basics: risk, time, diversification (15); 23 Index funds and fees (15); 24 Employer plans and the 401(k) match (20, irs.gov limits); 25 Traditional vs Roth IRA (20, irs.gov limits).
- Stage 6: 26 Why insurance exists: premiums and deductibles; 27 Health insurance terms; 28 Renters and auto basics; 29 Life and disability insurance: who it is for (15 each).
- Stage 7: 30 Planning retirement income (20); 31 Social Security: the claiming tradeoff (20); 32 Medicare basics and enrollment windows (20); 33 Required minimum distributions (20, irs.gov); 34 Wills, beneficiaries, and power of attorney (20); 35 Trusts: what they are and what to ask a professional (20).

What I would NOT build, and why:
- Individual stock, crypto, or options lessons: speculative, high harm, fast stale.
- Withdrawal strategy, annuity, or "which Medicare plan" lessons: this is personal advice and cannot be reviewed here.
- Trust design or state-specific estate law: needs a lawyer; lesson 35 is vocabulary and questions only.
- A separate Family and kids stage: overlaps lessons 7 and 8 and adds review load for little new content.
- Tax filing or self-employment stages: out of scope in the original spec (no tax advice).
- Any badge or XP for linking accounts or spending (banned).

Pushback on the request, plainly:
1. Triple the catalog at once is more content than anyone can review. Recommend phasing: Phase A (stages 3 to 5, 15 lessons, 250 XP) now; Phase B (stages 6 and 7, 10 lessons, 180 XP) only after a named reviewer exists. Without a reviewer, every added lesson raises the chance a wrong sentence stays live.
2. The 65+ example is the highest-risk content in the whole plan. It is the part most likely to read as advice. It is in Phase B, number-free where possible, with a professional-help boundary on every lesson, and lesson 35 limited to vocabulary and questions to ask.
3. Until Phase B ships, a 65+ user with consent sees no retirement lessons. Phase A suggests the existing scams (5) and tax checklist (9) lessons and nothing else age-specific. If the human wants retirement now, the cost is shipping Phase B content without a reviewer; I recommend against it.
4. Adding levels must never demote anyone. The first five levels keep their current thresholds, so a user at Money tree today stays there. This means Money tree is no longer the top level; that is the honest price of not taking levels away.

## Scope
Frontend only, static TypeScript content. No backend, migration, dependency, env, or deploy change.

Content (Phase A, then Phase B)
- New lessons in `src/content/lessons.ts`, new facts in `src/content/facts.ts`, new `stages` metadata (name, blurb, order, phase). A "track" becomes a "stage" in copy (code may keep `tracks`); each stage keeps its tab and `?tab=<slug>` slug derived from the stage id. Existing slugs `money-foundations` and `taxes-and-programs` do not change.
- Each lesson: 150 to 300 word body, 3 quiz questions with explanations, fixed XP, at least one source, `lastReviewed`, and a `claims` field: `"irs-confirmed"` (has KeyFacts, every figure from `facts`) or `"evergreen"` (no dollar amounts, percentages, or dated thresholds in body, quiz, or explanations). `taxYear` applies to irs-confirmed lessons.
- Disclaimer: tax lessons keep "General education, not tax or legal advice." Every other lesson shows "General education, not financial, tax, or legal advice." Stage 5 lessons 24 and 25 and all of Stage 7 also show a note: "This is general information. For your own situation, talk to a qualified professional." Lesson 35 states that trust rules vary and a lawyer should be consulted.
- Language rules: no "you should" for investing, claiming, enrolling, or estate choices; describe tradeoffs and questions to ask. No product, brand, fund, or provider names. No expected-return numbers.
- Calculators: lesson 17 payoff order (pure function plus Recharts, small defaults, rejects zero or negative input). No other new calculator.

Stage timeline and levels
- You tab gets a "Your journey" card: ordered list of stages with number, name, lesson count, "n of m completed", XP in the stage, and a state: Completed (check), In progress (ring), Not started. Every row links to its stage tab. Nothing is locked, greyed out, or hidden; order is fixed and never rearranged by age.
- A stage with a "Suggested for you" tag (text, plus an info line explaining why) appears only for consenting users (see Age tailoring).
- Stage tab header adds an eyebrow "Stage 3 of 5" (of 7 in Phase B) and a one-line "What you will learn".
- Levels (derived on the client, nothing stored): 1 Sprout 0, 2 Seedling 20, 3 Sapling 60, 4 Young tree 105, 5 Money tree 135 (unchanged), 6 Grove 215, 7 Orchard 300, 8 Forest 380 (Phase A). Phase B adds 9 Evergreen 480. Gaps: 20, 40, 45, 30, 80, 85, 80, 100. Each new level needs a sprout-family icon in the same style.
- "All complete" state: when every lesson in the current catalog is done, the You tab shows a neutral "You have finished every lesson for now" with no pressure copy; adding a new stage later changes this to the resume card with no "you lost" language. Stage finished badge replaces "Track finished" in copy only; still derived, still not stored.
- Tab strip: You plus one tab per stage (6 tabs in Phase A, 8 in Phase B). Underline style, ring, and "n of m" stay. Scrolls sideways with an edge fade when it overflows; selected tab scrolled into view. The journey card is the primary navigator on narrow screens.

Age tailoring (read only, no new backend)
- Source: the existing `GET /api/profile` via `src/api/client.ts` and `LearnContext`; fields `age_bracket` and `age_consent_personalization` only. Not `AuthContext`, not `tokenStore`, no new route.
- Rule: if `age_consent_personalization` is true and `age_bracket` is present, Learn may use the bracket to choose suggestions. In every other case (consent false, bracket missing, profile request failing or loading, demo session), nothing age-based appears: no tag, no reorder, no copy that hints at age.
- The bracket is held in memory only. Never stored, never sent to Claude or a third party, never logged, never put in a URL, a test id, or analytics.
- What it changes: only (a) the "Suggested for you" tag on a stage row, and (b) which lessons "Picked for you" selects. Rule for Picked for you: at most 2 lessons; About you answers first (children, loans, income as today), then age fills remaining slots. It never changes order of stages or lessons, never locks, never hides.
- Mapping (first incomplete lesson of the first stage that matches, then the next):
  - 18 to 24: Stage 3, then Stage 4.
  - 25 to 34: Stage 4, then Stage 5.
  - 35 to 44: Stage 5, then Stage 6 (Phase B).
  - 45 to 54: Stage 5 (lessons 24, 25), then Stage 6.
  - 55 to 64: Stage 5 (lessons 24, 25), then Stage 7 (lessons 30, 31).
  - 65+: Stage 7 first (30, 31, 32, 33, 34), then lesson 5 (scams). Before Phase B ships, 65+ gets lesson 5 and lesson 9 only.
- Copy: "Picked for you" subtitle reads "Based on your answers and the age range you chose to share." Each age-picked lesson shows "Suggested for your age range". Never "because you are old" or any age label by name in copy.
- Where consent is changed: not in this scope (see Open questions).

Banned patterns (unchanged): no reward for spending or linking accounts, no XP tied to Plaid data, no streaks, loss framing, urgency, timers, fake scarcity, leaderboards, notifications, upsell; progress deletable.

## Non-goals
- No backend, API, migration, dependency, env var, auth, Plaid, or deploy change.
- No stored XP, level, or age; no new stored profile field.
- No locking or gating of stages; no reordering by age; no streaks.
- No Claude-generated lessons, no personalized financial advice, no product recommendations.
- No settings page or consent-revocation UI.
- No state-by-state or provider-specific content.

## Acceptance criteria
Each is testable by Vitest and Testing Library (V), Playwright or screenshots (P), or a manual check (M). PRs attach P evidence for light, dark, and 390.

Catalog and XP (content tests)
1. (V) Phase A: exactly 25 lessons in 5 stages with the names and counts in the table (6, 4, 5, 4, 6); lesson ids 1 to 10 keep their current titles, order, and XP; total XP is 400. Phase B adds stages 6 (4) and 7 (6): 35 lessons, 580 XP.
2. (V) Every lesson has exactly 3 quiz questions, each with an explanation, at least one source URL, a `lastReviewed` date, and a `claims` value; no duplicate ids.
3. (V) Freshness: any lesson older than 120 days fails; every irs-confirmed lesson and every fact has `taxYear` and `sourceUrl`; the existing freshness tests still pass.
4. (V) Evergreen lessons contain no `$` amounts, percentages, or four-digit years in body, quiz, or explanations (regex test over all text). Irs-confirmed lessons render every figure from `facts` (changing a fact changes rendered text).
5. (V) Every fact's `sourceUrl` host is `irs.gov` or a subdomain, unless it carries a human sign-off recorded in the PR (see Open questions).
6. (V) Disclaimer: every lesson page shows its disclaimer; lessons 24, 25, and all Stage 7 lessons also show the "talk to a qualified professional" note; lesson 35 shows the trust-rules-vary note.
7. (V) Copy lint over all lesson text: no em-dashes, no brand or provider names from a deny list, no "you should" or "you must" in stages 5 to 7, no "guaranteed", "risk-free", or return percentages.
8. (V) Calculator in lesson 17 matches hand-computed fixtures for both orders and rejects zero or negative input.

Levels and XP
9. (V) Thresholds: Phase A has 8 levels (0, 20, 60, 105, 135, 215, 300, 380); the first five equal today's values; thresholds are strictly increasing; the top threshold is at most total XP (400); a user with exactly 150 XP is still Money tree (unit test per level, boundary at each threshold and one below).
10. (V) Phase B adds level 9 Evergreen at 480, at most total XP (580); no earlier threshold changes.
11. (V) The largest gap between consecutive thresholds is at most 100 XP, and each stage can be completed to cross at least one threshold within or at the end of it (computed from the content table).
12. (V) Each level has a sprout-family icon that renders in light and dark; the level name appears as text next to every icon.
13. (V) A user with all lessons done sees "You have finished every lesson for now" and no pressure copy; with a new stage added and incomplete, the resume card returns and no text says anything was lost.

Journey and tabs
14. (V) The You tab shows a "Your journey" list with one row per stage in order 1 to N; each row exposes name, "n of m completed", XP, and a text state (Completed, In progress, Not started); every row is a link to `?tab=<stage slug>`; no row has `aria-disabled`, `disabled`, or a lock icon.
15. (V) Journey rows keep stage order regardless of age or answers.
16. (V) The tab strip has You plus one tab per stage; ARIA tabs behaviour (roving tabindex, Left, Right, Home, End with wrap, aria-controls and labelledby) still passes the existing tests; counts read "n of m completed" for every stage.
17. (V) `?tab=money-foundations` and `?tab=taxes-and-programs` still select those tabs; the new slugs select their tabs; unknown values open You.
18. (V) A stage tab shows "Stage k of N" and its one-line "What you will learn"; completed lessons stay compact; Up next highlight is not a lock.
19. (P) At 390, the strip scrolls sideways inside its own container with no page-level horizontal scroll, the selected tab is in view, and each tab and each journey row is at least 44px tall.
20. (P, M) Light and dark: text contrast at least 4.5:1, state chips and borders at least 3:1, focus ring visible on tabs and journey rows; state is never color alone.
21. (V) Under `prefers-reduced-motion: reduce`, journey ring and bar fills do not animate (class check as in the Learn spec).

Age tailoring
22. (V) Given `age_consent_personalization` true and `age_bracket` "65+", the journey shows "Suggested for you" on Stage 7 (Phase B) and "Picked for you" shows at most 2 lessons, led by About you answers when present, then lesson 30 and 31; each age-picked lesson shows "Suggested for your age range".
23. (V) Given consent true and each other bracket, the first suggested stage and lessons match the mapping above (table-driven test, one row per bracket).
24. (V) Given `age_consent_personalization` false, `age_bracket` present: no "Suggested for you" tag, no "age range" copy, Picked for you is driven only by About you answers; with no answers the card is hidden and the resume card carries the next step.
25. (V) Given the profile request fails, is loading, or returns no bracket: same as criterion 24, Learn still renders fully, and no error blocks reading (retry alert only if the profile read is the only failure; one alert total).
26. (V) Given a demo session, no age-based content and no `GET /api/profile` call from Learn.
27. (V) Network assertion: the only new request Learn makes is `GET /api/profile`; no new route, no `fetch`, no second axios instance; `age_bracket` is not written to `sessionStorage`, `localStorage`, the URL, or any log or test id.
28. (V) Phase A with a 65+ consenting user suggests lessons 5 and 9 only, no retirement lesson exists in the catalog, and the journey card shows no placeholder or "coming soon" row.
29. (V) Age never reorders stages, locks anything, or hides a lesson; the lesson count and order in each stage tab are identical with and without consent.

General
30. (V) Existing criteria of `financial-literacy-tab.md` and `learn-ui-polish.md` still pass unchanged; `PUT /api/learn/progress/{lesson_id}` accepts the new lesson ids (server validates format and length only; confirm no allowlist, see Open questions).
31. (V) Repo checks pass (`npm run lint`, `npx tsc -b`, `npm test`, `npm run build`); coverage in touched files does not drop; no `fetch`, `axios.create`, `localStorage`, `console.log`, `any`, or new dependency; Tailwind only.
32. (M) Copy check: no em-dashes, sentence case, none of the banned patterns.

## Phasing
- Phase A (recommended first PR set): Stage 3, 4, 5 content in three small PRs (one stage each, so review stays small), plus the journey card, new levels 6 to 8, and age tailoring for 18 to 64. 15 lessons, 250 XP, total 400.
- Phase B (later, after a named reviewer and human approval of the high-stakes content): Stages 6 and 7, level 9, 65+ and 55 to 64 suggestions. 10 lessons, 180 XP, total 580.
- Order inside Phase A: levels and journey UI with the existing 10 lessons first (verifiable by screenshots), then one stage per PR.

## Risks
- Human gates: age tailoring reads `age_bracket` and `age_consent_personalization` from `GET /api/profile`. That is demographic personal data, not Plaid or transaction data, and it needs no change to auth code if read through `LearnContext` and `src/api/client.ts`. The CLAUDE.md rule asks for explicit approval before code that reads or stores financial data; age is not financial data, but combined with the approved income band it is sensitive, so I am asking for explicit approval and not assuming it. It also depends on migration 007 from `signup-profile`, which is a separate gated change. No migration, dependency, env var, deploy config, auth code, or Plaid change is needed by this spec. If implementation seems to need one, stop and ask.
- Content accuracy is the main risk. No professional reviews this content. Retirement, Social Security, Medicare, trusts, and investing lessons can cause real financial harm if wrong or stale. Mitigations: KeyFact only for figures, irs.gov-only figures, evergreen lessons carry no numbers, advice-free wording, professional boundary notes, and the 120-day freshness test. Residual risk, stated plainly: an evergreen lesson can still be wrong in its non-numeric claims (for example how a program works), and the freshness test only checks the date, not truth. A user may still act on it. The risk is not eliminated, which is why Stage 7 is Phase B.
- Verification limit: in this environment only irs.gov is reachable. Facts proposed for confirmation on irs.gov (not yet confirmed here): FICA rates and withholding basics (lesson 11), W-4 purpose (12), student loan interest deduction rules (19), 401(k) and IRA contribution limits for the tax year (24, 25), required minimum distribution rules (33). Credit, student loan, investing, insurance, Social Security, Medicare, and estate lessons have no irs.gov primary source and must be evergreen and number-free. Their sources (for example consumerfinance.gov, studentaid.gov, ssa.gov, medicare.gov, investor.gov) cannot be opened from here, so a human must read each cited page in a browser before publish.
- Stale after a law change: retirement account limits and RMD ages changed recently and can change again. Mitigated by KeyFacts and the January review; owner is an open question.
- 65+ content close to advice: mitigated by wording rules (criterion 7) and the Phase B hold. Suggestions based on age may feel presumptuous; mitigated by neutral copy ("age range you chose to share") and consent.
- Levels no longer end at Money tree: a user at Money tree sees it as mid-ladder. Acceptable, no one is demoted.
- Tab strip with 6 to 8 tabs is dense; mitigated by scroll, ring counts, and the journey card. Fall back to a select control if testing shows trouble; needs a design call after Phase A screenshots.
- Review load: 25 new lessons is about 25 x 3 quiz items plus sources to verify by hand. One stage per PR keeps each review small.

## Open questions
1. Human approval needed: may Learn read `age_bracket` and `age_consent_personalization` from `GET /api/profile` (read-only, in memory, no storage)? Recommendation: yes, only with consent, only for stage tags and Picked for you. Also confirms migration 007 lands first.
2. Who owns the content review: the January fact review and the new-lesson review for Stages 3 to 7 (and the Plaid category mapping from the original spec)? Recommendation: name one person before Phase B; Phase A can go ahead on irs.gov facts and evergreen content, with the human reading each cited page in a browser.
3. Phase B timing and scope: ship Stage 6 and 7 later (recommended), or ship Stage 7 with Phase A to serve 65+ now? Recommendation: later, with lesson 35 limited to vocabulary and questions to ask, or dropped if no reviewer is available.
4. Where can a user change or withdraw personalization consent? `signup-profile` defers a settings page. Recommendation: accept that Learn only explains the source ("the age range you chose to share") with no control for now, and add a settings page as a separate spec; otherwise age tailoring should wait.
5. Level ladder: accept that Money tree (135) is no longer the top level, so that nobody loses a level? Recommendation: yes. The alternative (rescale so Money tree is last) demotes users and I recommend against it.
6. Allow a small human-confirmed non-IRS fact (for example the Medicare eligibility age) with a sign-off recorded per fact? Recommendation: no; keep Stage 7 number-free except IRS-confirmed RMD figures.
7. For engineering (needs `researcher`): does the server accept any lesson id string of valid format, or an allowlist? And does `GET /api/profile` work for the demo account? Criterion 30 and 26 depend on both.
