# impl: learn-mockup-nits

- Role: impl
- Task: apply three human nits (compact continue buttons, compact completed rows, You tab column order) plus fixes to learn tabs mockups and spec
- Branch: agent/financial-literacy
- Commit SHA(s): 30329d7
- Status: done

## Files changed
```
 docs/specs/financial-literacy-tab.md         |  9 ++++---
 docs/specs/mockups/learn-tabs/mobile.html    | 36 +++++++++++++++-------------
 docs/specs/mockups/learn-tabs/states.html    | 12 +++++++---
 docs/specs/mockups/learn-tabs/track-tab.html | 14 ++++++-----
 docs/specs/mockups/learn-tabs/you-tab.html   | 34 +++++++++++++-------------
 5 files changed, 61 insertions(+), 44 deletions(-)
```

## Commands run
```
playwright load of the four mockup files, pageerror and console error capture -> pass (0 errors each)
you-tab column check -> left: level, Badges, Your numbers; right: About you, Picked for you
```

## Not done / skipped
- No automated test (static HTML mockups and spec copy are exempt).

## Research used
- none

## Risks and open questions
- Mobile order chosen: resume, level, badges, About you, Picked for you, Your numbers.

## Suggested next step
- Human review of the updated mockups.
