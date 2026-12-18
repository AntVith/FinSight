# impl: landing-assemble

- Role: impl
- Task: assemble the new landing page (hero, product shot, statement, tour, security, questions, closing, footer), marketing header, harness scenarios
- Branch: agent/landing-redesign (start SHA c50c6db, not pushed)
- Commit SHA(s): 01c9d0d, 677e94b, 060d71f, fb7e5cc, d09ee75 plus two later commits (hero 390 fix, harness scenarios); see git log
- Status: done

## Files changed
```
 frontend/e2e-visual/README.md                      |   2 +-
 frontend/e2e-visual/run.mjs                        |   2 +-
 frontend/e2e-visual/scenarios.mjs                  | 101 ++-
 frontend/index.html                                |  14 +-
 frontend/src/App.test.tsx                          |  28 +-
 frontend/src/App.tsx                               |  23 +-
 .../LandingAccountsFlow/LandingAccountsFlow.tsx    |   8 +-
 .../src/components/LandingCta/LandingCta.test.tsx  |  71 ++
 frontend/src/components/LandingCta/LandingCta.tsx  |  77 ++
 .../LandingNarrativeStack.test.tsx                 |  21 -
 .../LandingNarrativeStack.tsx                      | 395 ---------
 .../LandingPreview/LandingPreview.test.tsx         |  32 -
 .../components/LandingPreview/LandingPreview.tsx   |  48 --
 .../LandingProductShot/LandingProductShot.test.tsx |  30 +
 .../LandingProductShot/LandingProductShot.tsx      | 125 +++
 frontend/src/components/Navbar/Navbar.test.tsx     |  33 +-
 frontend/src/components/Navbar/Navbar.tsx          |  49 +-
 frontend/src/data/landingMock.ts                   | 956 +--------------------
 frontend/src/index.css                             |   1 +
 frontend/src/types/index.ts                        |  13 +
 frontend/src/views/Landing.test.tsx                | 130 ++-
 frontend/src/views/Landing.tsx                     | 232 +++--
 22 files changed, 760 insertions(+), 1631 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass (no output)
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (295 passed)
cd frontend && npm run build -> pass (chunk size warning only)
cd frontend && npm run shots -> exit 1: all landing scenarios ok (no overflow, console errors, unmocked requests);
  only dashboard-budgets(-dark/-over) and chrome-sheet-budgets(-dark) at 390 report overflow (other worktree's pending Budgets fix)
```

## Not done / skipped
- Interaction checks from the spec (menu Escape/focus, resize with sheet open) are covered by existing MobileNavSheet tests, not new shots.

## Research used
- none

## Risks and open questions
- Demo user button removed from the marketing header (App.tsx, Navbar props, two App tests moved to LandingCta tests); the header matches the spec but App.tsx is outside the stated file list.
- Added token --color-on-accent-dark in index.css; theme-color meta changed to #0b7285.
- Hero flow component got a small 390 fix (grid columns, stacked totals).
- Tour sticky top (52px) is slightly above the 65px header; no visible overlap in shots.

## Suggested next step
- Merge with the dashboard worktree and rerun npm run shots; then QA and product review.
