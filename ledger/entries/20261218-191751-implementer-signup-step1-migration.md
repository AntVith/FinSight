# impl: signup-step1-migration

- Role: impl
- Task: Step 1 of signup-phone-2fa: migration 006 and user/phone verification repositories
- Branch: agent/signup-phone-2fa
- Commit SHA(s): 85e3dca (start 223dd98)
- Status: done

## Files changed
Own files only (the range also contains the sibling step 2 commits):
```
 backend/db/migrations/006_phone_profile.sql        |  35 ++++
 backend/db/repository/phone_profile_test.go        | 155 ++++++++++++++++
 backend/db/repository/phoneverifications.go        | 129 ++++++++++++++
 backend/db/repository/phoneverifications_test.go   | 121 +++++++++++++
 backend/db/repository/users.go                     | 198 +++++++++++++++++++++
 backend/db/repository/users_test.go                | 160 +++++++++++++++++
```

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l db -> pass (empty)
cd backend && go vet ./... -> pass
TEST_DATABASE_URL=<local throwaway pg16> go test ./... -count=1 -> pass (all packages ok, integration tests ran)
cd backend && go test ./... -coverpkg=./... -coverprofile=... -> pass; total 77.5%
go test ./db/repository -cover -> 87.8% of statements
```

## Not done / skipped
- No send_count column: each send is a row; per-phone hourly count is COUNT(*) by phone_e164 and created_at.
- GetUserByEmail/GetUserByID left unchanged (8 columns) because internal/auth sqlmock tests depend on them and auth is out of scope. Added GetUserDetailsByEmail/GetUserDetailsByID returning phone and profile fields; step 3 should switch callers.
- Baseline coverage for the repository package was not measured separately (new code is covered).

## Research used
- none

## Risks and open questions
- Invalidation reuses consumed_at (no separate invalidated_at).
- Local Postgres was started for integration tests, then database dropped and server stopped.

## Suggested next step
- Step 3 auth service uses CreateUserPending, GetUserDetailsBy*, and the verification repo functions.
