# impl: chrome-menus

- Role: impl
- Task: account menu, mobile menu sheet, header/sub-nav wiring, Update data moved into the sub-header row
- Branch: agent/theme-chrome (start SHA 468d28c, not pushed)
- Commit SHA(s): f9180f6 c13ba05 d2b17dd 79a3381 5f43a52 09beddb f7547d4 f1b654e (last 4 before the ledger commits are the B3 follow-up)
- Status: done

## Files changed
```
 frontend/e2e-visual/scenarios.mjs                  |  88 +++++++++-
 frontend/src/App.test.tsx                          |  35 +++-
 frontend/src/App.tsx                               |   2 -
 .../components/AccountMenu/AccountMenu.test.tsx    | 112 ++++++++++++
 .../src/components/AccountMenu/AccountMenu.tsx     | 165 ++++++++++++++++++
 .../DashboardSubNav/DashboardSubNav.test.tsx       |  49 +++++-
 .../components/DashboardSubNav/DashboardSubNav.tsx |  70 +++++---
 .../MobileNavSheet/MobileNavSheet.test.tsx         | 158 +++++++++++++++++
 .../components/MobileNavSheet/MobileNavSheet.tsx   | 194 +++++++++++++++++++++
 frontend/src/components/Navbar/Navbar.test.tsx     |  69 ++++++--
 frontend/src/components/Navbar/Navbar.tsx          |  86 +++++----
 frontend/src/hooks/useFocusTrap.test.tsx           |  50 ++++++
 frontend/src/hooks/useFocusTrap.ts                 |  36 ++++
 frontend/src/hooks/useMediaQuery.test.tsx          |  29 +++
 frontend/src/hooks/useMediaQuery.ts                |  25 +++
 frontend/src/hooks/useScrollLock.test.tsx          |  25 +++
 frontend/src/hooks/useScrollLock.ts                |  13 ++
 frontend/src/test/viewport.ts                      |  50 ++++++
 frontend/src/views/Dashboard.test.tsx              |  41 ++++-
 frontend/src/views/Dashboard.tsx                   | 130 ++++++++++----
 frontend/src/views/DashboardBudgets.tsx            |   2 +-
 .../20261218-032126-implementer-chrome-menus.md    |  59 +++++++
 22 files changed, 1367 insertions(+), 121 deletions(-)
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
- Sheet slide and scrim fade animations omitted (reduced motion satisfied trivially).
- Choosing /connect or the marketing Sign in from the sheet leaves focus to the browser default (new page); only dashboard rows focus the heading.

## B3 follow-up (commands rerun)
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (44 files, 274 tests)
cd frontend && npm run build -> pass
cd frontend && npm run shots -> exit 0, all scenarios ok at 1280 and 390 (budgets overflow fixed)
```
- Sticky: Navbar bar now has a fixed height (72px below md, 64px from md, +1px border); DashboardSubNav is sticky top-[73px] md:top-[65px] z-40, under the navbar's z-50 wrapper. Scenario chrome-sticky-scrolled asserts the row sits at the navbar bottom after scrolling and saves viewport shots to e2e-visual/out.
- Budgets: cause was the unbudgeted-spend span pushing the header row to 410px; fixed with flex-wrap.
- Heading focus: sheet links pass router state focusHeading; Dashboard focuses its h1 (tabIndex -1, outline-none) on that navigation only, not on desktop tab clicks.

## Known gaps for later slices
- Landing ids /#what-it-does, /#security, /#questions are for slice D.
- Desktop marketing header text (Log in / Sign up vs Get started) is for slice D.

## Research used
- none

## Risks and open questions
- Marketing anchors /#what-it-does, /#security, /#questions need matching ids on the landing page (landing slice).
- Marketing header still shows "Log in"/"Sign up" on desktop, not "Get started".
- Not run by me: AuthContext, src/auth, client.ts untouched.

## Suggested next step
- Decide on sticky sub-header and heading focus, then continue the landing slice.
