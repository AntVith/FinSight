# impl: learn-content

- Role: impl
- Task: step 2, Learn lesson content, facts, shared types, freshness tests
- Branch: agent/financial-literacy
- Commit SHA(s): 68857db
- Status: done

## Files changed
```
 frontend/src/content/content.test.ts | 165 +++++++++++++++
 frontend/src/content/facts.ts        |  36 ++++
 frontend/src/content/index.ts        |  15 ++
 frontend/src/content/lessons.ts      | 397 +++++++++++++++++++++++++++++++++++
 frontend/src/types/index.ts          |  52 +++++
 5 files changed, 665 insertions(+)
```
(stat limited to frontend; sibling implementers commit backend files on this branch)

## Commands run
```
cd frontend && npm ci -> pass
npm run lint -> pass (no output)
npx tsc -b -> pass (no output)
npm test -> pass (445 passed)
npx vitest run src/content -> pass (35 passed)
npm run test:coverage -> pass (All files 94.5 stmts / 90.53 branch / 93.07 funcs / 94.77 lines)
```

## Not done / skipped
- irs.gov is not reachable from this session (host not allowed), so nothing was confirmed from a primary source.
- Lessons 9 and 10 contain no figures, by design. Standard deduction or credit amounts not added.

## Research used
- none

## Risks and open questions
- Unconfirmed: exact irs.gov URL for Trump account facts (used https://www.irs.gov/trumpaccounts); fact wording for the seed (no dollar amount stated) and Form 4547 purpose ("form used to set up an account") rely on the spec's verified list only. Re-check on irs.gov.
- Source links for non-IRS lessons (CFPB, FDIC, FTC, Investor.gov) and the IRS filing and credits pages were not fetched; verify they resolve.
- LearnProfile uses income_band per task; spec says monthly_income_cents. Reconcile with backend step.
- Lesson text is unreviewed by a tax professional.

## Suggested next step
- Allow www.irs.gov, confirm facts and URLs, then wire views to src/content.
