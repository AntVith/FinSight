# impl: subhead-coral-closing-copy

- Role: impl
- Task: Apply human decisions: coral shared numeral subhead (variation b), reordered lines, new closing copy, remove subheads.html
- Branch: agent/landing-overview-redesign
- Commit SHA(s): aef2310
- Status: done

## Files changed
```
 docs/specs/landing-redesign.md                     |  63 ++----
 docs/specs/mockups/README.md                       |   5 +-
 .../mockups/landing-redesign/landing-mobile.html   |  10 +-
 docs/specs/mockups/landing-redesign/landing.html   |  10 +-
 docs/specs/mockups/landing-redesign/subheads.html  | 215 ---------------------
 .../mockups/overview-redesign/mobile-nav.html      |   2 +-
 6 files changed, 34 insertions(+), 271 deletions(-)
```

## Commands run
```
python3 contrast calc: --spark #E5533D on white -> 3.73:1 (min 3.0 for large text)
grep for subheads|One update here|variation letters|old line order in docs/specs -> pass (no stale hits)
grep for em-dashes in landing-redesign.md and mockups -> pass (none)
playwright landing.html at 1280, landing-mobile.html at 390 -> pass (no horizontal overflow, no console errors)
```

## Not done / skipped
- none (also updated the hero text in overview-redesign/mobile-nav.html to match the new copy)

## Research used
- none

## Risks and open questions
- none

## Suggested next step
- Human reviews the hero screenshots.
