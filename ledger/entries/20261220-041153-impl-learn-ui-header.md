# impl: learn-ui-header

- Role: impl
- Task: Step A of learn-ui-polish: remove Dashboard eyebrow, sr-only tab h1, tighter padding, no shell h1 on lesson routes, mobile current-tab label
- Branch: agent/learn-ui-polish
- Commit SHA(s): cb8d63c
- Status: done

## Files changed
```
 .../DashboardSubNav/DashboardSubNav.test.tsx       | 30 +++++++++++
 .../components/DashboardSubNav/DashboardSubNav.tsx | 16 +++++-
 frontend/src/views/Dashboard.test.tsx              | 63 ++++++++++++++++++++--
 frontend/src/views/Dashboard.tsx                   | 29 ++++------
 4 files changed, 113 insertions(+), 25 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (81 files, 640 tests)
```

## Not done / skipped
- none (npm ci was needed first; node_modules was absent)

## Research used
- none

## Risks and open questions
- Mobile label uses data-testid current-tab-label; Update data wrapper is now right-aligned (ml-auto) instead of full-width justify-between.

## Suggested next step
- Review, then lesson view (other agent) owns the lesson h1.
