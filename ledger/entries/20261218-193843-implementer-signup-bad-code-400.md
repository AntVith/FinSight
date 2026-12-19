# impl: signup-bad-code-400

- Role: impl
- Task: map bad or forged code to 400 on POST /api/auth/verify-phone and /api/auth/resend-code
- Branch: agent/signup-phone-2fa
- Commit SHA(s): d350387, 559be36
- Status: done

## Files changed
(start SHA bf86ad23062b9a3c92783574380a6cdf4dc1637d; filtered to backend and README.md because a frontend implementer commits concurrently)
```
 README.md                      |  2 +-
 backend/api/auth_handlers.go   | 18 ++++++++++++++++--
 backend/api/auth_phone_test.go | 35 +++++++++++++++++++++++++++++------
 backend/openapi.yaml           | 23 +++++++++++++++--------
 4 files changed, 61 insertions(+), 17 deletions(-)
```

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l . -> pass (no output)
cd backend && go vet ./... -> pass
cd backend && go test ./... -> pass (no DB)
TEST_DATABASE_URL=<throwaway local postgres> go test -count=1 -p 1 ./... -> pass (all packages ok)
go test ./api -cover with DB -> 91.2% (baseline 91.1%)
```
Throwaway Postgres 16 was stopped and its data directory removed.

## Not done / skipped
- Running without -p 1 against one shared DB makes repository tests collide across packages; unrelated to this change.

## Research used
- none

## Risks and open questions
- verify-phone with a login challenge now also returns 400 (was 401); frontend only calls it for signup.
- login/verify and invalid-credentials login stay 401 by design.

## Suggested next step
- Frontend should treat 400 on these routes as a wrong code.
