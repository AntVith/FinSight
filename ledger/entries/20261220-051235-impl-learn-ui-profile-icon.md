# impl: learn-ui-profile-icon

- Role: impl
- Task: drop redundant Transactions label; show Learn level icon as the avatar in AccountMenu
- Branch: agent/learn-ui-polish
- Commit SHA(s): bae0c3d, 33c7db5, c96ecd2
- Status: done

## Files changed
```
 .../components/AccountMenu/AccountMenu.test.tsx    | 25 ++++++++++++++--------
 .../src/components/AccountMenu/AccountMenu.tsx     | 17 ++++++++-------
 frontend/src/views/DashboardTransactions.test.tsx  |  2 +-
 frontend/src/views/DashboardTransactions.tsx       |  5 +----
 4 files changed, 27 insertions(+), 22 deletions(-)
```

## Commands run
```
npm run lint -> pass
npx tsc -b -> pass
npm test -> pass (94 files, 757 tests, before the final icon size tweak; AccountMenu+Navbar rerun 23 pass)
npm run build -> pass
npm run shots -- --only chrome / dashboard-transactions -> ok
```

## Not done / skipped
- none

## Research used
- none

## Risks and open questions
- Sprout glyph sits low in its viewBox, so it looks small in the avatar; fixing belongs to the LevelIcon redesign.
- Level name is exposed via aria-describedby (sr-only span), since the button aria-label overrides content.

## Suggested next step
- Review screenshots after the LevelIcon redesign lands.
