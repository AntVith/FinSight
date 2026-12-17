# implementer: test-coverage-residual-be

- Role: implementer
- Task: cover remaining crypto, auth, insight upsert and seeddemo branches (tests only)
- Branch: agent/test-coverage
- Commit SHA(s): 3dacea2
- Status: done

## Files changed
```
 backend/api/http_plaid_test.go         | 473 +++++++++++++++++++++++++++++++++  (other implementer, not mine)
 backend/cmd/seeddemo/main_test.go      | 128 +++++++++
 backend/db/repository/insights_test.go |  18 ++
 backend/internal/auth/service_test.go  |  30 +++
 backend/internal/crypto/crypto_test.go |  25 ++
 5 files changed, 674 insertions(+)
```

## Commands run
```
go test ./internal/... ./db/... ./cmd/... -count=2 -race -> pass (all packages ok)
gofmt -l . -> empty for my files
go vet ./internal/... ./db/... ./cmd/... -> see risks (api WIP file from another implementer printed syntax errors)
```
Coverage: Decrypt 90%, BearerMiddleware 90.9%, UpsertInsight 92.3%, ensureDemoUserExists 100%.

## Not done / skipped
- Unreachable, no seam added: crypto Encrypt/Decrypt NewCipher/NewGCM/rand errors (key fixed at 32 bytes); mintAccessJWT signing error (HS256 with []byte); parseAccessJWT keyfunc alg checks (parser WithValidMethods rejects first); newRefreshNonce and issueStoredRefreshPair rand/mint errors; BearerMiddleware empty-token branch (trimmed "Bearer" fails prefix check first); UpsertInsight recommendations marshal ([]string); insights.go:125 marshal of string-only request; seeddemo mustWorkingDir error branch.
- Other seeddemo functions need Plaid or full sync; not tested.

## Research used
- none

## Risks and open questions
- go vet on api/ failed in another implementer's in-progress http_plaid_test.go.

## Suggested next step
- Re-run vet once the api tests are committed.
