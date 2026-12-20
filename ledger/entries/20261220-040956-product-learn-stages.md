# product: learn-stages

- Role: product
- Task: Spec the Learn expansion (new stages, stage timeline, level thresholds, age tailoring) with mockups
- Branch: agent/learn-stages
- Commit SHA(s): e65f09e
- Status: done

## Files changed
```
 docs/specs/learn-stages.md                         | 176 +++++++++++++++++++++
 docs/specs/mockups/learn-stages/README.md          |  11 ++
 docs/specs/mockups/learn-stages/levels.html        |  44 ++++++
 docs/specs/mockups/learn-stages/mobile.html        |  72 +++++++++
 .../specs/mockups/learn-stages/picked-for-you.html |  58 +++++++
 docs/specs/mockups/learn-stages/stage-tab.html     |  67 ++++++++
 docs/specs/mockups/learn-stages/you-tab.html       |  96 +++++++++++
 7 files changed, 524 insertions(+)
```

## Commands run
```
none (no Bash; read and write tools only)
```

## Not done / skipped
- No irs.gov fact confirmation (lesson facts are candidates only).
- Mockups not opened in a browser or screenshotted; no Bash available.

## Research used
- none

## Risks and open questions
- Human approval needed to read age_bracket and age_consent_personalization in Learn; depends on signup-profile migration 007.
- Owner of content review for Stages 3 to 7 and the January fact review.
- Phase B (retirement, estate, insurance) timing and professional-help boundary.
- No consent-revocation path in scope; level ladder keeps Money tree at 135 so it is no longer top.
- Needs researcher: lesson id validation on the server, and GET /api/profile for the demo account.

## Suggested next step
- Human answers the open questions; then engineering-manager plans Phase A (journey and levels first, then one stage per PR).
