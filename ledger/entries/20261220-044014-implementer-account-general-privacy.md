# impl: account-general-privacy

- Role: impl
- Task: Step 5 of account-settings: General and Privacy tabs (AC8, AC11, AC14)
- Branch: agent/account-settings
- Commit SHA(s): a2ce2e9
- Status: done

## Files changed
Start SHA 2b47658dbcc94523f1ca456f2a4e87724888885f.
```
 frontend/src/hooks/useProfile.test.tsx     |  92 ++++++++++++
 frontend/src/hooks/useProfile.ts           |  67 +++++++++
 frontend/src/types/index.ts                |   5 +
 frontend/src/views/AccountGeneral.test.tsx | 140 ++++++++++++++++++
 frontend/src/views/AccountGeneral.tsx      | 230 ++++++++++++++++++++++++++++-
 frontend/src/views/AccountPrivacy.test.tsx | 124 ++++++++++++++++
 frontend/src/views/AccountPrivacy.tsx      | 145 +++++++++++++++++-
 7 files changed, 799 insertions(+), 4 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (87 files, 660 tests)
```

## Not done / skipped
- client.ts already had getProfile and updateProfile; no change. Profile answers are read-only on General (editing stays in the Finish your profile modal).
- Privacy h2 is "Privacy and consents" to match the shell's App routing test.

## Research used
- none

## Risks and open questions
- One earlier full run showed a transient Dashboard.test failure from a sibling's in-progress files; it passed on rerun.
- Optimistic personalization-off also clears answers locally, mirroring backend behavior.

## Suggested next step
- Review, then QA.
