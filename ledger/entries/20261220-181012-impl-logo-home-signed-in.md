# impl: logo-home-signed-in

- Role: impl
- Task: logo links to /dashboard when signed in, / when signed out
- Branch: agent/logo-home-signed-in
- Commit SHA(s): 520302c
- Status: done

## Files changed
```
 frontend/src/components/Navbar/Navbar.test.tsx | 10 ++++++++++
 frontend/src/components/Navbar/Navbar.tsx      | 10 +++++++---
 2 files changed, 17 insertions(+), 3 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
npx tsc -b -> pass
npm test -> pass (759 passed)
```

## Not done / skipped
- none

## Research used
- none

## Risks and open questions
- Marketing route still renders for signed-in users who visit / directly; out of scope.

## Suggested next step
- Review and open PR to dev.
