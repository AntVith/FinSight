# qa: account-settings

- Role: qa
- Task: QA review of agent/account-settings against docs/specs/account-settings.md (AC 1-16, QA expectations)
- Branch: agent/account-settings
- Commit SHA(s): reviewed 0ced4ac (merged with origin/dev); no source changes
- Status: done (verdict FAIL, narrow: frontend coverage dipped)

## Files changed
```
Review only. Reviewed: git diff --stat origin/dev..HEAD -> 62 files, 2744 insertions, 427 deletions.
This entry is the only file added by QA.
```

## Commands run
```
cd backend && go build ./... ; gofmt -l . ; go vet ./... -> pass (gofmt empty)
cd backend && go test ./... -> pass (all ok)
TEST_DATABASE_URL=<throwaway local scratch db> go test ./... -count=1 -> pass, 0 skips (DB-backed tests ran)
  without the var: 20 SKIP lines (DB tests skipped by design)
cd backend && go test ./... -coverpkg=./... -coverprofile -> total 80.6% (origin/dev 80.2%, via temp worktree, removed)
cd frontend && npm run lint -> pass (no output); npx tsc -b -> pass
cd frontend && npm run build -> pass (only chunk size warning)
cd frontend && npm test -> pass: 90 files, 691 tests
cd frontend && npm run test:coverage -> Stmts 94.95% (2918/3073), Branches 91.13% (1800/1975), Funcs 93.83%, Lines 95.90%
  origin/dev: Stmts 95.01%, Branches 91.44%, Funcs 93.62%, Lines 95.76%
```

## Not done / skipped
- Manual checks (375px, keyboard pass, dark mode per tab) not performed; untestable here.
- Scratch Postgres cluster was started by QA, db created then dropped, cluster stopped. No real database touched.

## Research used
- none

## Risks and open questions
- FAIL reason: frontend statement and branch coverage dropped (-0.06, -0.31 pts) against origin/dev. Uncovered new branches: hooks/useAccounts.ts:27-31 (cancel and error guards, 50% branch, no dedicated test file), hooks/useProfile.ts:35-39 and 60-71 (cancel guards, null-profile guards, 68.75% branch), AccountBanks.tsx:40, Register.tsx:44,77,340. Feasible (unmount mid-fetch, rejected fetch, failed save rollback).
- Flags: no migrations, no dependency, auth, env, or deploy changes. termsVersion unchanged (v1-sandbox, matches legal.ts). localStorage use is theme only (pre-existing key, tests). No secrets, console, fetch, any, ts-ignore, commented-out code, or em-dashes in added lines (product code, ledger, docs).
- AC met: 1-15 (see report); AC16 fails only on the coverage clause. Approved deviations accepted.

## Suggested next step
- Implementer adds useAccounts.test and hook tests for cancel, error, and rollback paths; re-run frontend coverage to match or exceed 95.01 / 91.44.
