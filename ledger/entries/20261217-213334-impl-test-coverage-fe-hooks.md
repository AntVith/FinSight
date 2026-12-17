# impl: test-coverage-fe-hooks

- Role: impl
- Task: tests for tokenStore, usePlaidLink and main.tsx bootstrap
- Branch: agent/test-coverage
- Commit SHA(s): f388475
- Status: done

## Files changed
```
 frontend/src/auth/tokenStore.test.ts     |  69 +++++++++++++++++
 frontend/src/hooks/usePlaidLink.test.tsx | 126 +++++++++++++++++++++++++++++++
 frontend/src/main.test.tsx               |  26 +++++++
 3 files changed, 221 insertions(+)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm run test:coverage -> pass (38 files, 229 tests; all files 98.77% lines)
```

## Not done / skipped
- client.ts lines 106, 134-136, 140 left uncovered: logout and refresh use refreshIsolationClient, so the api interceptor never sees those paths; 106 needs a request with no config. Unreachable without editing client.ts.

## Research used
- none

## Risks and open questions
- none

## Suggested next step
- QA review of the new tests.
