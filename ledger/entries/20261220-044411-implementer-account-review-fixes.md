# impl: account-review-fixes

- Role: impl
- Task: Review round 1 fixes (5 items) for account-settings
- Branch: agent/account-settings
- Commit SHA(s): 108d743
- Status: done

## Files changed
Start SHA df936fc8884d1405dfabe925404d1acf42f85fa3.
```
 frontend/src/content/legal.ts               |  9 +++++++
 frontend/src/hooks/useProfile.test.tsx      | 24 +++++++++++++++++
 frontend/src/hooks/useProfile.ts            | 24 ++++++++++++-----
 frontend/src/views/AccountGeneral.test.tsx  |  1 +
 frontend/src/views/AccountGeneral.tsx       |  3 +++
 frontend/src/views/AccountPrivacy.test.tsx  | 26 +++++++++++++------
 frontend/src/views/AccountPrivacy.tsx       | 18 +++++++++++++
 frontend/src/views/AccountSecurity.test.tsx | 28 +++++++++++++-------
 frontend/src/views/AccountSecurity.tsx      | 40 +++++++++++++++++++++--------
 9 files changed, 140 insertions(+), 33 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (87 files, 662 tests)
```

## Not done / skipped
- Unsaved-changes warning deferred per instruction. Acceptance date is stated as not shown (not in profile response).

## Research used
- none

## Risks and open questions
- useProfile rollback now restores only the fields the failed change touched.
- Security Log out mirrors App's handler (navigate to / then sign out).

## Suggested next step
- Re-review.
