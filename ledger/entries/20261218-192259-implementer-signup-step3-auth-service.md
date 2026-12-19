# impl: signup-step3-auth-service

- Role: impl
- Task: Step 3 of docs/plans/signup-phone-2fa.md, auth service logic (phone codes, register, login challenge)
- Branch: agent/signup-phone-2fa
- Commit SHA(s): 9532be0 (start 24333a1e5fdee00dba5862529351f95296cc032b)
- Status: done

## Files changed
```
 backend/internal/auth/age.go             |  68 ++++
 backend/internal/auth/age_test.go        |  60 +++
 backend/internal/auth/phone.go           | 448 ++++++++++++++++++++++
 backend/internal/auth/phone_mock_test.go | 611 +++++++++++++++++++++++++++++++
 backend/internal/auth/phone_test.go      | 577 +++++++++++++++++++++++++++++
 backend/internal/auth/service.go         |   8 +
 6 files changed, 1772 insertions(+)
```

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l . -> pass (no output)
cd backend && go vet ./... -> pass
cd backend && go test ./... (no DB) -> pass (all packages ok)
TEST_DATABASE_URL=<throwaway local postgres> go test ./... -> pass (all ok)
go test ./internal/auth -cover: 95.4% without DB, 96.3% with DB (base 93.3% without DB)
go test ./... -coverpkg=./... (with DB) -> total 88.3%; "no such tool covdata" notices for untested pkgs are environmental
```
Throwaway Postgres was started under /var/tmp and is stopped and removed after the run.

## Not done / skipped
- 24h pending-user purge helper: needs a new repository function (users.go is out of scope for this step); deferred.
- Handlers, routes, openapi, http.go wiring, SMS_PROVIDER selection, per-IP and per-phone HTTP limiters: step 4.
- Legacy Register and Login left unchanged so existing handlers and tests keep working.

## Research used
- none

## Risks and open questions
- Resend cooldown compares the DB created_at default to the service clock; prod clocks agree, tests use real-time-based fake clocks.
- Login for a pending (unverified phone) account resumes the signup challenge; step 4 should expose this in the login response.
- Service gets demo email from existing DEMO_USER_EMAIL env in NewFromEnv (no new env var).

## Suggested next step
- Step 4: handlers calling the exported methods below, SetSMSSender wiring, limiters, openapi.
