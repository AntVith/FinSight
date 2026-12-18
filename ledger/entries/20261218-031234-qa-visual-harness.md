# qa: visual-harness

- Role: qa
- Task: Review slice A (visual verification harness) against acceptance criteria, base 7354b2e
- Branch: agent/visual-harness
- Commit SHA(s): start 62b8716 (no source commits by QA)
- Status: done. Verdict PASS

## Files changed
```
(QA changed no source; reviewed diff 7354b2e..62b8716)
 .gitignore                                         |   3 +
 frontend/e2e-visual/README.md                      |  28 ++
 frontend/e2e-visual/fixtures.d.mts                 |  45 +++
 frontend/e2e-visual/fixtures.mjs                   | 324 +++
 frontend/e2e-visual/run.mjs                        | 292 +++
 frontend/e2e-visual/scenarios.mjs                  |  64 ++
 frontend/eslint.config.js                          |   2 +-
 frontend/package-lock.json                         |  30 ++
 frontend/package.json                              |   4 +-
 frontend/src/test/e2eFixtures.test.ts              |  63 ++
 ledger/entries/...-implementer-visual-harness.md   |  51 ++
```

## Commands run
```
cd frontend && npm run lint -> pass (no output)
cd frontend && npx tsc -b -> pass (exit 0)
cd frontend && npm test -> pass (234 passed)
cd frontend && npm run build -> pass ("built in 690ms"; no playwright in dist)
npm run shots -> exit 1: 30 scenario-runs, only failures are "horizontal overflow" at 390 on all dashboard-* scenarios; 0 console errors, 0 unmocked requests
npm run shots (port 5199 occupied) -> refused: "port 5199 is already in use"
npm run shots -- --only budgets-over --port 5311 --viewports 1280 --out <scratch> -> ok, 1 screenshot, no vite process left
```

## Not done / skipped
- Go checks skipped: no backend files in diff.
- Coverage run skipped: only new logic is the fixture test; harness .mjs is dev tooling.

## Research used
- none

## Risks and open questions
- eslint.config.js adds e2e-visual to ignores (small, justified, harness is plain .mjs).
- Real overflow confirmed: dashboard 390 screenshot is 425px wide and the Budgets tab is clipped.

## Suggested next step
- Fix the dashboard tab strip overflow in the next slice.
