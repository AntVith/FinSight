# impl: signup-step5-profile

- Role: impl
- Task: Step 5, profile endpoints and legacy add-phone (backend only)
- Branch: agent/signup-phone-2fa
- Commit SHA(s): 2970a69 (openapi), 6f2fbe9
- Status: done

## Files changed
```
 backend/api/http.go                       |  10 +
 backend/api/profile_handlers.go           | 266 +++++++++++++++++++++++++
 backend/api/profile_handlers_test.go      | 318 ++++++++++++++++++++++++++++++
 backend/db/repository/users.go            |  57 ++++++
 backend/internal/auth/phone.go            |  55 ++++++
 backend/internal/profile/enums.go         |  37 ++++
 backend/internal/profile/validate.go      |  98 +++++++++
 backend/internal/profile/validate_test.go |  86 ++++++++
 backend/openapi.yaml                      | 260 ++++++++++++++++++++++++
 9 files changed, 1187 insertions(+)
```
(Start SHA 5e9966b; stat limited to backend/ because a frontend implementer commits concurrently.)

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l . -> pass (no output)
cd backend && go vet ./... -> pass
TEST_DATABASE_URL=<throwaway local postgres> go test ./... -> pass (all packages ok)
go test ./... -coverpkg=./... -coverprofile -> total 87.2%; new Validate 100%, handlers 63-100%, error branches only uncovered
```
Throwaway Postgres was stopped and deleted afterwards.

## Not done / skipped
- No pre-change coverage baseline (a git stash for it was declined as unsafe with a concurrent sibling); all new logic is covered by tests.
- Repo-level sqlmock tests for the three new repository funcs (covered via DB-backed handler tests only).

## Research used
- none

## Risks and open questions
- Enum values are proposals; human must approve before the frontend modal ships.
- DOB is never returned (age and age_bracket only); no owner-only DOB exposure added.
- add-phone verify takes phone plus code (number is saved only after verify, so an abandoned flow cannot lock a legacy user into the signup challenge at login). Wrong code is 400, not 401, to avoid the client refresh interceptor.
- profile_completed means any answer stored; withdrawing consent clears answers; skipped:true ignores all other fields.
- Per-phone limiter is process-local, as in signup.

## Suggested next step
- Frontend steps 9 and 10 against backend/openapi.yaml.
