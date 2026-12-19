# impl: signup-review1-backend

- Role: impl
- Task: backend review round 1 (limiter, atomic attempt cap, coverage, login SMS budget, comment, age tests)
- Branch: agent/signup-phone-2fa
- Commit SHA(s): 1c618cc, b8b4e19, 2b11aee, 578a2e0 (start 65bb0ee)
- Status: done

## Files changed
```
 backend/api/auth_handlers.go                     |  14 +-
 backend/api/auth_phone_mock_test.go              | 490 +++++++++++++++++++++++
 backend/api/auth_phone_test.go                   |  56 +++
 backend/api/http.go                              |   3 +-
 backend/api/profile_handlers.go                  |   7 -
 backend/db/repository/phone_profile_test.go      |  66 ++-
 backend/db/repository/phoneverifications.go      |  20 +-
 backend/db/repository/phoneverifications_test.go |  12 +-
 backend/db/repository/users.go                   |   6 +-
 backend/internal/auth/age_test.go                |  25 ++
 backend/internal/auth/phone.go                   |  20 +-
 backend/internal/auth/phone_mock_test.go         | 180 +++++++++
 12 files changed, 861 insertions(+), 38 deletions(-)
```

## Commands run
```
cd backend && go build ./... && gofmt -l . && go vet ./... -> pass (gofmt silent)
cd backend && go test ./... -count=1 -> pass (15 packages ok)
TEST_DATABASE_URL=<throwaway local pg> go test -p 1 -count=1 ./... -> pass (15 ok); db dropped and stopped
```
Coverage, no DB, `go test ./... -count=1 -cover` (origin/dev -> HEAD):
```
api 78.2 -> 82.5 | internal/auth 93.3 -> 95.6 | db/repository 84.9 -> 85.6
cmd (no tests on dev) -> 31.9 | internal/phone, profile 100 | internal/sms 97.9
repo total (-coverpkg=./...) 77.3 -> 82.6
```
Note: runs without -count=1 reuse cached results and gave stale, misleadingly low totals (63%).

## Fixes
1. Per-phone process limiter removed from register and add-phone (DB enforces 5 per phone per hour after validation); test sends 12 invalid register requests for one number, all 400.
2. ClaimPhoneVerificationAttempt (UPDATE ... WHERE attempts < max RETURNING) replaces read-then-increment; sqlmock tests plus a 25-goroutine DB test (exactly 5 claims).
3. Coverage: sqlmock handler tests for register, verify, resend, login, login verify, profile and add-phone; add-phone service tests.
4. LoginWithSendGate: authSMSSendIPLimiter spent only when a code is about to send; password-only logins not counted; exhausted gate returns 429 via ErrTooManyCodes. Tests in service, api sqlmock and DB flow.
5. users.go comment reflowed and reworded.
6. 25th-birthday boundary test and no age_bracket column test (DB-gated).

## Not done / skipped
- No openapi/README change: no visible behavior change except /auth/login may now return 429 when a code is due and the hourly IP budget is spent.

## Research used
- none

## Risks and open questions
- openapi.yaml does not yet list 429 for /auth/login; CEO may want it added.
- Wrong-code on add-phone/verify share an attempt now claimed before the compare; a correct final guess still works (5 attempts allowed).

## Suggested next step
- Re-run engineering review.
