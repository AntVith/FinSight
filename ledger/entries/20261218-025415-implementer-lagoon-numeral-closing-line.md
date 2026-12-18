# impl: lagoon-numeral-closing-line

- Role: impl
- Task: hero numeral uses lagoon accent (coral removed); closing sub line drops "once"
- Branch: agent/landing-overview-redesign
- Commit SHA(s): dfe3b07 (start 4400122)
- Status: done

## Files changed
```
 docs/specs/landing-redesign.md                     | 24 +++++++++++-----------
 docs/specs/mockups/README.md                       |  2 +-
 .../mockups/landing-redesign/landing-mobile.html   |  8 ++++----
 docs/specs/mockups/landing-redesign/landing.html   |  8 ++++----
 4 files changed, 21 insertions(+), 21 deletions(-)
```

## Commands run
```
grep -rniE "coral|spark|E5533D|once and you" docs/specs -> pass (no matches)
playwright at 1280 and 390 -> pass (overflow 0, no console errors)
python3 WCAG contrast of #0B7285 on white -> 5.59
```

## Not done / skipped
- none

## Research used
- none

## Risks and open questions
- none

## Suggested next step
- Human review of the hero screenshots.
