# impl: account-profile-backend

- Role: impl
- Task: PUT /api/profile accepts marketing_consent, first_name, last_name, phone (Step 1)
- Branch: agent/account-settings
- Commit SHA(s): ebb924f
- Status: done

## Files changed
```
 backend/api/profile_handlers.go           | 31 +++++++++++++
 backend/api/signup_db_test.go             | 15 ++++++-
 backend/api/signup_test.go                | 65 +++++++++++++++++++++++++--
 backend/db/repository/users.go            | 15 +++++--
 backend/db/repository/users_test.go       |  3 +-
 backend/internal/profile/validate.go      | 74 +++++++++++++++++++++++++++++++
 backend/internal/profile/validate_test.go | 25 +++++++++++
 backend/openapi.yaml                      | 17 ++++++-
 8 files changed, 235 insertions(+), 10 deletions(-)
```

## Commands run
```
cd backend && go build ./... && gofmt -l . && go vet ./... && go test ./... -> pass (all packages ok)
```

## Not done / skipped
- DB-backed tests (signup_db_test.go round trip) were not confirmed to execute locally; they use testdb.Open and run only with a database.

## Research used
- none

## Risks and open questions
- SaveProfileState now writes names, phone and marketing consent too; callers must pass the full merged state (zero values null the columns). Only the profile handler and tests call it.
- Names capped at 100 characters (my choice, documented in openapi).

## Suggested next step
- Frontend wiring to the new fields, then review.
