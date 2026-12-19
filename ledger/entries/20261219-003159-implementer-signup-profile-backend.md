# impl: signup-profile-backend

- Role: impl
- Task: remove SMS and Twilio from the backend, keep signup profile fields, optional unverified phone and profile endpoints
- Branch: agent/signup-profile
- Commit SHA(s): 8312ca1 (openapi, alone), 7887793 (code and tests), 663916f (README). Note: my staged deletions were also swept into sibling commit 2b69278 (its message is frontend-only) because the index is shared.
- Status: done

## Files changed
```
(start 9005ab2; includes only backend and README paths)
 README.md                                        |  23 +-
 backend/.env.example                             |   8 -
 backend/api/auth_handlers.go                     | 224 ++-----
 backend/api/auth_phone_mock_test.go              | 490 --------------
 backend/api/auth_phone_test.go                   | 677 -------------------
 backend/api/http.go                              |  47 +-
 backend/api/http_db_test.go                      |  94 ++-
 backend/api/http_test.go                         |  15 +-
 backend/api/profile_handlers.go                  |  97 +--
 backend/api/profile_handlers_test.go             | 318 ---------
 backend/api/signup_db_test.go                    | 130 ++++
 backend/api/signup_test.go                       | 497 ++++++++++++++
 backend/cmd/main.go                              |  26 -
 backend/cmd/sms_provider.go                      |  52 --
 backend/cmd/sms_provider_test.go                 |  79 --
 backend/db/migrations/006_phone_profile.sql      |  26 +-
 backend/db/repository/phone_profile_test.go      | 165 ++---
 backend/db/repository/phoneverifications.go      | 133 ----
 backend/db/repository/phoneverifications_test.go | 125 ----
 backend/db/repository/stale_signups_test.go      |  71 --
 backend/db/repository/users.go                   | 153 +----
 backend/db/repository/users_test.go              | 118 +---
 backend/go.mod                                   |   4 +-
 backend/go.sum                                   |  15 +-
 backend/internal/auth/age_test.go                |  14 +
 backend/internal/auth/phone.go                   | 533 ---------------
 backend/internal/auth/phone_mock_test.go         | 791 -----------------------
 backend/internal/auth/phone_test.go              | 577 -----------------
 backend/internal/auth/purge_test.go              |  26 -
 backend/internal/auth/register.go                | 113 ++++
 backend/internal/auth/register_test.go           | 242 +++++++
 backend/internal/auth/service.go                 |   9 +-
 backend/internal/phone/e164.go                   |  84 +--
 backend/internal/phone/e164_test.go              |  67 +-
 backend/internal/sms/*                           | 342 deletions
 backend/openapi.yaml                             | 326 +---------
```
`git diff origin/dev -- backend/go.mod backend/go.sum backend/cmd backend/.env.example` is empty; `go mod tidy` leaves no diff.

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l . -> pass (no output)
cd backend && go vet ./... -> pass
cd backend && go test -count=1 ./... -> pass (all packages ok)
TEST_DATABASE_URL=<throwaway local postgres> go test -p 1 -count=1 ./... -> pass; DB-gated tests ran (0 skipped in api and db/repository); cluster stopped and deleted
psql: migrations 001-005 then 006 twice on a fresh DB with a legacy row -> pass (row intact, no errors)
go test -count=1 ./... -coverpkg=./... (no DB), blocks merged across test binaries:
  origin/dev (temporary worktree, removed): total 77.3, api 78.2, internal/auth 93.3, db/repository 89.2
  this branch:                              total 80.0, api 80.5, internal/auth 94.6, db/repository 90.4, internal/phone 100, internal/profile 100
```

## Not done / skipped
- No dedicated "DB at 005" Go test: it would drop columns on a shared test DB. Covered manually with psql instead (above), plus the Go test that reruns the 006 script twice and checks a legacy row.
- cmd and db packages have no tests (no-go-covdata tool noise only; same as origin/dev).

## Research used
- none

## Risks and open questions
- 006 was edited in place. Any local DB that already applied the old 006 keeps phone_verified_at and phone_verifications (harmless, unused); drop them by hand or recreate the DB.
- Login 401 message is now "Invalid email or password" (capital I) as instructed; origin/dev used lowercase. The register and login envelopes carry no `status` field (the frontend contract did not need it).
- phone.Mask is kept per instructions but has no production caller now.
- Index sharing with the frontend implementer put my staged deletions in their commit 2b69278; history is as committed, not rewritten.

## Suggested next step
- Reviewer: confirm the capital-I login message with the frontend, then run QA.
