# impl: account-shell

- Role: impl
- Task: Step 3 of account-settings: frontend shell (routes, tabs, Appearance, Security, nav cleanup)
- Branch: agent/account-settings
- Commit SHA(s): 7233651
- Status: done

## Files changed
Start SHA 4655a6d. Range also contains a sibling backend implementer's commits; frontend-only stat shown.
```
 frontend/src/App.test.tsx                          | 48 +++++++++++++++---
 frontend/src/App.tsx                               | 45 +++++++++++------
 .../components/AccountMenu/AccountMenu.test.tsx    | 56 ++++++++++++++------
 .../src/components/AccountMenu/AccountMenu.tsx     | 16 ++++--
 .../components/AccountTabs/AccountTabs.test.tsx    | 56 ++++++++++++++++++++
 .../src/components/AccountTabs/AccountTabs.tsx     | 55 ++++++++++++++++++++
 frontend/src/components/Navbar/Navbar.test.tsx     | 23 +++------
 frontend/src/components/Navbar/Navbar.tsx          | 53 -------------------
 frontend/src/views/Account.test.tsx                | 59 ++++++++++++++++++++++
 frontend/src/views/Account.tsx                     | 26 ++++++++++
 frontend/src/views/AccountAppearance.test.tsx      | 53 +++++++++++++++++++
 frontend/src/views/AccountAppearance.tsx           | 33 ++++++++++++
 frontend/src/views/AccountBanks.tsx                |  3 ++
 frontend/src/views/AccountGeneral.tsx              |  3 ++
 frontend/src/views/AccountPrivacy.tsx              |  3 ++
 frontend/src/views/AccountSecurity.test.tsx        | 18 +++++++
 frontend/src/views/AccountSecurity.tsx             | 11 ++++
 frontend/src/views/PrivacyPolicy.tsx               |  3 ++
 frontend/src/views/Terms.tsx                       |  3 ++
 19 files changed, 457 insertions(+), 110 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass (no output)
cd frontend && npx tsc -b -> pass (no output)
cd frontend && npm test -> pass (82 files, 635 tests)
```

## Not done / skipped
- General, Banks, Privacy, Terms, PrivacyPolicy are heading-only placeholders for later steps.
- DashboardAccounts.tsx left in place but unrouted (step 4 owns it); DashboardSubNav, Dashboard, MobileNavSheet untouched.
- No em-dash or coverage run beyond the test suite.

## Research used
- none

## Risks and open questions
- /terms and /privacy added to the marketing navbar set so logged-out visitors do not see app links.
- AccountMenu now needs a Router ancestor (it renders a Link).

## Suggested next step
- Step 4: move DashboardAccounts into AccountBanks and remove Accounts and theme toggle from sub-nav, Dashboard, MobileNavSheet.
