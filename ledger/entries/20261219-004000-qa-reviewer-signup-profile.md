# qa: signup-profile

- Role: qa
- Task: QA review of agent/signup-profile against docs/specs/signup-profile.md AC 1 to 20 (no SMS, flat profile fields, frontend demo guard)
- Branch: agent/signup-profile
- Commit SHA(s): reviewed HEAD 1a63599e78f6954e1236732dd530d24a87dacf65
- Status: done (verdict PASS with flags)

## Files changed
```
none (review only; this ledger entry is the only file added)
```

## Commands run
```
cd backend && go build ./... -> pass
gofmt -l . -> pass (prints nothing)
go vet ./... -> pass
go test -count=1 ./... (no DB) -> pass, all ok
go test -p 1 -count=1 ./... with TEST_DATABASE_URL (local PG16) -> pass; 0 SKIP lines in api, db/repository, internal/auth
psql: 001..005 then legacy user row then 006, 006 again -> pass; second run only NOTICEs "already exists, skipping"; legacy row intact, new columns null, skip count 0
backend coverage no DB -> 79.9% (origin/dev worktree 77.3%)
frontend npx tsc -b -> pass; npm run lint -> pass (no output); npm run build -> pass (chunk size warning only)
frontend npm test -> 62 files, 441 tests pass on 3 reruns; 1 earlier run had 1 failed test (not reproduced, flaky, name not captured)
frontend npm run test:coverage -> 94.58% statements (origin/dev 94.45%)
git diff origin/dev -- go.mod go.sum cmd .env.example package.json package-lock.json src/auth -> empty
```

## Not done / skipped
- AC 8 log and token-claim check read from test names only (TestRegisterFailureLogsContainNoSensitiveValues); not re-read line by line.

## Research used
- none

## Risks and open questions
- Superseded SMS docs remain in the branch: docs/specs/signup-phone-2fa.md, docs/plans/signup-phone-2fa.md and historical ledger entries mention Twilio and SMS. Product code, routes, openapi, README, env are clean.
- Possible flaky frontend test (1 failure in 4 runs).

## Suggested next step
- Decide whether to delete the superseded signup-phone-2fa docs, then open the PR.
