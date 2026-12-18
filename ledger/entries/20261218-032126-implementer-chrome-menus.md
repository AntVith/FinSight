# impl: chrome-menus

- Role: impl
- Task: account menu, mobile menu sheet, header/sub-nav wiring, Update data moved into the sub-header row
- Branch: agent/theme-chrome (start SHA 468d28c, not pushed)
- Commit SHA(s): f9180f6 c13ba05 d2b17dd 
- Status: done

## Files changed
```
 frontend/e2e-visual/scenarios.mjs                  |  68 +++++++-
 frontend/src/App.test.tsx                          |   7 +-
 frontend/src/App.tsx                               |   2 -
 .../components/AccountMenu/AccountMenu.test.tsx    | 112 ++++++++++++
 .../src/components/AccountMenu/AccountMenu.tsx     | 165 ++++++++++++++++++
 .../DashboardSubNav/DashboardSubNav.test.tsx       |  41 ++++-
 .../components/DashboardSubNav/DashboardSubNav.tsx |  69 +++++---
 .../MobileNavSheet/MobileNavSheet.test.tsx         | 158 +++++++++++++++++
 .../components/MobileNavSheet/MobileNavSheet.tsx   | 191 +++++++++++++++++++++
 frontend/src/components/Navbar/Navbar.test.tsx     |  69 ++++++--
 frontend/src/components/Navbar/Navbar.tsx          |  83 +++++----
 frontend/src/hooks/useFocusTrap.test.tsx           |  50 ++++++
 frontend/src/hooks/useFocusTrap.ts                 |  36 ++++
 frontend/src/hooks/useMediaQuery.test.tsx          |  29 ++++
 frontend/src/hooks/useMediaQuery.ts                |  25 +++
 frontend/src/hooks/useScrollLock.test.tsx          |  25 +++
 frontend/src/hooks/useScrollLock.ts                |  13 ++
 frontend/src/test/viewport.ts                      |  50 ++++++
 frontend/src/views/Dashboard.test.tsx              |  41 ++++-
 frontend/src/views/Dashboard.tsx                   | 111 ++++++++----
 20 files changed, 1229 insertions(+), 116 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (44 files, 271 tests)
cd frontend && npm run build -> pass
cd frontend && npm run shots -> 5 scenarios fail at 390 with horizontal overflow, all on /dashboard/budgets (dashboard-budgets, -dark, -over, chrome-sheet-budgets, -dark); every other scenario ok (/dashboard overview overflow is gone); no unmocked requests or console errors
```
Screenshots viewed with Read: sheet on Overview, account menu dark at 390, Update data idle at 1280, marketing menu at 390.

## Not done / skipped
- Focus moves to the new page heading after choosing a sheet row (criterion 36): focus returns to the Menu button instead; needs a heading focus hook in the views.
- Sheet slide and scrim fade animations omitted (reduced-motion satisfied trivially).
- DashboardSubNav is no longer in the sticky header wrapper (it lives in Dashboard.tsx), so the tab row scrolls away.
- Budgets page overflow at 390 comes from the month stepper in DashboardBudgets.tsx (min-w-[9rem]), body restyle out of scope.

## Research used
- none

## Risks and open questions
- Marketing anchors /#what-it-does, /#security, /#questions need matching ids on the landing page (landing slice).
- Marketing header still shows "Log in"/"Sign up" on desktop, not "Get started".
- Not run by me: AuthContext, src/auth, client.ts untouched.

## Suggested next step
- Decide on sticky sub-header and heading focus, then continue the landing slice.
