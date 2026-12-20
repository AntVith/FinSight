# eng: account-settings-review

- Role: eng
- Task: review agent/account-settings against spec and plan
- Branch: agent/account-settings
- Commit SHA(s): reviewed HEAD 7cb9d7e (base origin/dev)
- Status: done

## Files changed
```
ledger entry only; review diff was 58 files, 2481 insertions, 427 deletions (git diff --stat origin/dev..HEAD)
```

## Commands run
```
cd backend && gofmt -l . ; go build ./... ; go vet ./... ; go test ./... -> pass
cd frontend && npm run lint ; npx tsc -b -> pass
cd frontend && npm test -> pass (87 files, 660 tests)
cd frontend && npm run test:coverage -> Statements 94.9, Branches 91.09, Functions 93.73, Lines 95.83
grep of added lines for em-dashes, console.*, fetch(, axios.create, export default, type Props, any -> none
```

## Verdict
APPROVE. PUT /api/profile merges identity via ValidateIdentity over the stored user, so partial bodies from FinishProfileModal cannot null columns; the skip path returns before the write; errors are wrapped; SQL is schema-qualified; demo sessions issue no PUT (tested); no PII in logs; usePlaidLink and token code untouched.

## Not done / skipped
- none

## Research used
- none

## Risks and open questions
- Signup defaults marketing_consent to false, not on as the human first said; the spec recommended this, confirm the human accepted it.
- useProfile.save reads profile from a closure, so two overlapping saves could roll back to a stale snapshot (minor).

## Suggested next step
- QA pass, then PR.
