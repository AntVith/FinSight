# impl: merge-dev-signup-profile

- Role: impl
- Task: merge origin/dev (PR #30 learn tabs) into agent/signup-profile; renumber our migration 006 to 007
- Branch: agent/signup-profile
- Commit SHA(s): 01c81d8 (rename 006 to 007), 1b9ca78 (merge commit)
- Status: done

## Files changed
Start SHA d76abc6. The full start..HEAD stat is 111 files because it includes everything PR #30 brought in via the merge; the rename commit's own stat is below, followed by the PR-vs-dev total.
```
 .../migrations/{006_phone_profile.sql => 007_phone_profile.sql}   | 0
 backend/db/repository/phone_profile_test.go                       | 4 ++--
 docs/specs/signup-profile.md                                      | 8 ++++----
 3 files changed, 6 insertions(+), 6 deletions(-)
```
`git diff --stat origin/dev..HEAD`:  62 files changed, 5090 insertions(+), 207 deletions(-)

## Conflict resolutions
- Migration: ours renamed to backend/db/migrations/007_phone_profile.sql (git mv, content unchanged; 006_learn.sql untouched). Updated phone_profile_test.go (name and path) and docs/specs/signup-profile.md. No other live references; historical ledger entries left as is.
- backend/api/http.go: kept both route sets in the BearerMiddleware group (/profile GET/PUT and the five /learn routes).
- frontend/src/views/Dashboard.test.tsx: kept both test sets (modal tests and the learn h1 test); shared beforeEach, fresh user id per test and the profile mock cover both.
- ledger/CURSOR: took origin/dev's version.
- Auto-merged Dashboard.tsx (modal mount plus dev's Learn title logic), client.ts, types, openapi (profile and learn paths each present once), README read and coherent.

## Commands run
```
cd backend: go build ./... -> pass; gofmt -l . -> empty; go vet ./... -> pass
go test -count=1 ./... (no DB) -> pass, all packages ok
TEST_DATABASE_URL=<throwaway pg16> go test -p 1 -count=1 ./... -> pass, all packages ok
Fresh DB: runner applied 001..005, 006_learn, 007_phone_profile in order (schema_migrations confirmed).
Legacy DB at 006 with a legacy user row, then runner applied 007 -> row kept, phone/dob null, TestMigration007Reruns... pass
backend coverage -coverpkg=./... total: 80.2% (origin/dev worktree: 77.8%)
cd frontend: npx tsc -b, npm run lint, npm run build -> pass
npm test x3 -> 78 files, 612 tests passed each run (origin/dev: 581)
npm run test:coverage statements: 94.95% (origin/dev 94.88%)
git diff origin/dev on go.mod/go.sum/cmd/.env.example/package*.json/src/auth/AuthContext.tsx -> empty
```

## Not done / skipped
- Not pushed. ledger/CURSOR not advanced.

## Research used
- none

## Risks and open questions
- PR #30's tests all run and pass (learn_test.go, repository/learn_test.go, LearnContext, LearnTabs, LearnLessonCard, DashboardLearn, DashboardLearnLesson, Dashboard learn h1 test).
- internal/phone package is E.164 normalization only (no SMS).

## Suggested next step
- Push agent/signup-profile and re-check PR #31 CI.
