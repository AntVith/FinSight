# impl: visual-harness

- Role: impl
- Task: Slice A, visual verification harness (Playwright + Vite dev server, all /api mocked)
- Branch: agent/visual-harness
- Commit SHA(s): 58e674d
- Status: done

## Files changed
```
 .gitignore                            |   3 +
 frontend/e2e-visual/README.md         |  28 +++
 frontend/e2e-visual/fixtures.d.mts    |  45 +++++
 frontend/e2e-visual/fixtures.mjs      | 312 ++++++++++++++++++++++++++++++++++
 frontend/e2e-visual/run.mjs           | 263 ++++++++++++++++++++++++++++
 frontend/e2e-visual/scenarios.mjs     |  69 ++++++++
 frontend/eslint.config.js             |   2 +-
 frontend/package-lock.json            |  30 ++++
 frontend/package.json                 |   4 +-
 frontend/src/test/e2eFixtures.test.ts |  58 +++++++
 10 files changed, 812 insertions(+), 2 deletions(-)
```
Start SHA 7354b2e. Lockfile diff adds only playwright 1.63.0 and playwright-core 1.63.0 (+ the devDependency entry); nothing else.

## Commands run
```
cd frontend && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci -> pass
npm run lint -> pass (no output)
npx tsc -b -> pass (exit 0)
npm test -> pass (234 passed, includes 5 new fixture tests)
npm run build -> pass (only the existing chunk size warning)
grep -ril playwright dist | wc -l -> 0
npm run shots -> exit 1: 11 of 11 dashboard scenarios fail at 390 only, "horizontal overflow"; all 1280 and all marketing pages ok; zero unmocked requests, zero console errors
git status --short -> out/ not listed (ignored)
```

## Not done / skipped
- Finding (existing app, not fixed): at 390px every /dashboard page overflows horizontally. The sub-nav tab row (src/components/DashboardSubNav/DashboardSubNav.tsx, flex gap-1 without overflow-x-auto) is wider than the viewport; "Budgets" is clipped. The shots command therefore exits non-zero until that is fixed or the check is waived.

## Research used
- none

## Risks and open questions
- Time is frozen with page.clock.setFixedTime at 2026-06-15; fixtures are built around that month.

## Suggested next step
- Fix the sub-nav overflow in a separate src change, then shots should go green.

## Feedback round 1 (fix commit 7ede9af)
1. Port probe (127.0.0.1 and ::1) before spawn, fails fast; alive check after readiness. 2. --port / SHOTS_PORT. 3. SIGTERM then SIGKILL on our process group after 3s. 4. Budgets derived from the ledger (new test asserts food spent equals ledger). 5, 6. Comment and test title fixed. 7. Lockfile has no install script for playwright, so SKIP env is not needed; README corrected.
Commands: lint pass; tsc -b pass; npm test pass (234); npm run build pass (0 errors); with a throwaway listener on 5199: npm run shots exited 1 in 0.46s with "port 5199 is already in use"; after killing only that listener, shots --only budgets ran (1280 ok, 390 overflow finding unchanged).
