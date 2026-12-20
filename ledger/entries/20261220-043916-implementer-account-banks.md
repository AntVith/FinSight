# impl: account-banks

- Role: impl
- Task: Step 4 of account-settings: Linked banks tab, remove Accounts from dashboard, Connect returns to /account/banks
- Branch: agent/account-settings
- Commit SHA(s): e93a1b9 (the two DashboardAccounts deletions were swept into a sibling commit via the shared index)
- Status: done

## Files changed
Start SHA 2b47658, stat limited to my paths.
```
 .../DashboardSubNav/DashboardSubNav.test.tsx       |   1 -
 .../components/DashboardSubNav/DashboardSubNav.tsx |   1 -
 .../MobileNavSheet/MobileNavSheet.test.tsx         |   3 +-
 frontend/src/hooks/useAccounts.ts                  |  46 ++++
 frontend/src/views/AccountBanks.test.tsx           |  80 +++++++
 frontend/src/views/AccountBanks.tsx                | 252 ++++++++++++++++++++-
 frontend/src/views/Connect.test.tsx                |   6 +-
 frontend/src/views/Connect.tsx                     |   2 +-
 frontend/src/views/Dashboard.test.tsx              |   6 +-
 frontend/src/views/Dashboard.tsx                   |  12 +-
 frontend/src/views/DashboardAccounts.test.tsx      |  61 -----
 frontend/src/views/DashboardAccounts.tsx           | 176 --------------
 12 files changed, 387 insertions(+), 259 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> 86 pass, 1 fail: App.test "/account/privacy" heading "Privacy and consents" (sibling AccountPrivacy work in progress, not my files)
```

## Not done / skipped
- accountsLedger outlet context kept (Overview net worth still uses it).
- MobileNavSheet.tsx had no Accounts item (generic); only its test fixture changed.
- usePlaidLink and token code untouched; Connect.tsx changed only the post-sync navigate target.

## Research used
- none

## Risks and open questions
- Dashboard title test row for /dashboard/accounts replaced by /dashboard Overview.
- Old /dashboard/accounts redirect to /account/banks (App.tsx, step 3) unchanged.

## Suggested next step
- Re-run full suite once the privacy implementer commits.
