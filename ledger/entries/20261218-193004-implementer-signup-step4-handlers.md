# impl: signup-step4-handlers

- Role: impl
- Task: Step 4 handlers, routes, rate limits, SMS wiring, contract for phone-verified signup (start SHA 375b7f8)
- Branch: agent/signup-phone-2fa
- Commit SHA(s): 99a628c (openapi), 1514313 (handlers, limits, wiring, tests, purge), e35870f (README, .env.example)
- Status: done

## Files changed
```
 README.md                                   |  22 +-
 backend/.env.example                        |   7 +
 backend/api/auth_handlers.go                | 260 +++++++++---
 backend/api/auth_phone_test.go              | 598 ++++++++++++++++++++++++++++
 backend/api/http.go                         |  40 +-
 backend/api/http_db_test.go                 |  96 +----
 backend/api/http_test.go                    |  11 +-
 backend/cmd/main.go                         |  26 ++
 backend/cmd/sms_provider.go                 |  51 +++
 backend/cmd/sms_provider_test.go            |  67 ++++
 backend/db/repository/stale_signups_test.go |  71 ++++
 backend/db/repository/users.go              |  22 +
 backend/db/repository/users_test.go         |  20 +
 backend/internal/auth/phone.go              |  18 +-
 backend/internal/auth/purge_test.go         |  26 ++
 backend/openapi.yaml                        | 245 ++++++++++--
 16 files changed, 1411 insertions(+), 169 deletions(-)
```

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l . -> pass (empty)
cd backend && go vet ./... -> pass
TEST_DATABASE_URL=<throwaway local pg> go test -p 1 ./... -> pass (all packages ok)
go test ./... (no DB, DB tests skip) -> pass
go test -p 1 -cover ./api ./internal/auth ./db/repository -> api 95.0% (base 94.6), auth 96.3% (base 96.3), repository 96.7% (base 96.7)
go test -p 1 ./... -coverpkg=./... -coverprofile -> tests pass; go tool cover -func total 67.2% (with DB)
```
Throwaway Postgres 16 was started under the scratchpad and is stopped and removed at the end.

## Not done / skipped
- No way to read a code from the fake sender outside tests (decision: least risky; a log or endpoint for codes risks leaking in a misconfigured deploy). Manual end-to-end runs need Twilio test credentials.
- GetUserByEmail/Register/Login service methods still exist (seeddemo uses Register); not removed.

## Research used
- none

## Risks and open questions
- Edited outside the listed files with reason: backend/internal/auth/phone.go (added PendingResult.Purpose so the client knows verify-phone vs login/verify for an unverified-signup login; plus PurgeUnverifiedSignups), backend/db/repository/users.go (additive DeleteStaleUnverifiedSignups, uses DB clock because users.created_at is a zoneless timestamp; only rows with terms_accepted_at set, no refresh tokens, unverified phone), backend/cmd/sms_provider.go (testable sender selection).
- Default SMS_PROVIDER=fake delivers nothing: a deploy that forgets SMS_PROVIDER=twilio silently cannot send codes. Consider failing boot when fake is chosen outside dev.
- Register creates the user before sending; if the send fails (provider error, per-phone DB limit) the pending row stays and a retry gets 409 until the user logs in (which resumes the signup challenge) or the 24h purge runs.
- Per-phone and per-challenge limiters are process-local; the per-phone limiter counts a request before other validation, so garbage requests can spend a victim number's budget (bounded by per-IP limits).
- Login now allows verify-phone/login-verify/resend to share one 10/min per-IP limiter.

## Suggested next step
- Frontend step 6 types/client against openapi (status discriminator: authenticated | challenge_required; purpose signup | login).
