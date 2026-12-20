# impl: dashboard-polish

- Role: impl
- Task: hide restated page title/eyebrow; use Learn level icon as profile avatar
- Branch: agent/dashboard-polish
- Commit SHA(s): 0e90a6d, 049ef51
- Status: done

## Files changed
```
 .../components/AccountMenu/AccountMenu.test.tsx    | 10 ++++----
 .../src/components/AccountMenu/AccountMenu.tsx     | 29 +++-------------------
 frontend/src/views/Dashboard.tsx                   | 21 ++++------------
 frontend/src/views/DashboardTransactions.test.tsx  |  1 -
 frontend/src/views/DashboardTransactions.tsx       |  7 +-----
 5 files changed, 15 insertions(+), 53 deletions(-)
```

## Commands run
```
npx tsc -b -> pass
npm run lint -> pass
npm test x3 -> pass (612 passed, 78 files; first run had 1 expected failure, fixed)
npm run build -> pass
npm run test:coverage -> pass (statements 94.95, base 94.88)
```

## Not done / skipped
- Screenshot check skipped (needs mocked API); no dev servers started.

## Research used
- none

## Risks and open questions
- Removed the "Transactions" h2 (and its test assertion); the sr-only h1 now supplies the heading. Kept Accounts institution h2s (distinct), Overview and Learn have no restating labels.
- AccountMenu now shows the first level icon when Learn is loading, errored or absent (previously no icon).

## Suggested next step
- Visual check in browser, light and dark.
