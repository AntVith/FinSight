# impl: account-theme-save

- Role: impl
- Task: fix Account page theming and the always-visible Save changes button
- Branch: agent/account-fixes
- Commit SHA(s): 16bd2c8, 517bd40
- Status: done

## Files changed
(start a137e0f; frontend only, sibling spec/ledger commits excluded)
```
 frontend/e2e-visual/run.mjs                |  2 +-
 frontend/e2e-visual/scenarios.mjs          | 12 +++++--
 frontend/src/views/Account.test.tsx        |  7 ++++
 frontend/src/views/Account.tsx             | 33 ++++++++++---------
 frontend/src/views/AccountGeneral.test.tsx | 52 ++++++++++++++++++++++++++++--
 frontend/src/views/AccountGeneral.tsx      | 35 +++++++++++++-------
 6 files changed, 109 insertions(+), 32 deletions(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (94 files, 762 tests)
cd frontend && npm run build -> pass
cd frontend && npm run shots -- --only account- -> pass (every tab, light and dark, 1280 and 390)
```

## Not done / skipped
- No screenshot of the read-only demo General tab (covered by unit tests).

## Research used
- none

## Risks and open questions
- Root cause 1: Account had no page background (body has none; Dashboard paints its own), so dark-mode light text sat on white. Fixed with a themed wrapper in Account.tsx.
- The harness did not seed auth for /account (redirected to sign in); now it does.
- Root cause 2: the button always rendered; on the demo account it was a disabled dead control, otherwise it was always enabled. Now hidden when read-only, disabled until dirty.

## Suggested next step
- Review, then continue with the account-polish spec.
