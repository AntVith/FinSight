# impl: landing-blocks

- Role: impl
- Task: Landing redesign slice D step 1, building blocks only (not wired into Landing.tsx)
- Branch: agent/landing-redesign
- Commit SHA(s): 0d83022
- Status: done

## Files changed
```
 .../LandingAccountsFlow.test.tsx                   | 102 +++++++
 .../LandingAccountsFlow/LandingAccountsFlow.tsx    | 165 ++++++++++
 .../LandingHeroSubhead/LandingHeroSubhead.test.tsx |  31 ++
 .../LandingHeroSubhead/LandingHeroSubhead.tsx      |  31 ++
 .../components/LandingTour/LandingTour.test.tsx    | 115 +++++++
 .../src/components/LandingTour/LandingTour.tsx     | 332 +++++++++++++++++++++
 .../RevealOnScroll/RevealOnScroll.test.tsx         |  57 ++++
 .../components/RevealOnScroll/RevealOnScroll.tsx   |  26 ++
 frontend/src/data/landingMock.ts                   | 120 +++++++-
 frontend/src/hooks/useMediaQuery.ts                |  22 ++
 frontend/src/hooks/usePrefersReducedMotion.ts      |   5 +
 frontend/src/hooks/useRevealOnScroll.ts            |  41 +++
 frontend/src/test/landingMotion.ts                 |  48 +++
 frontend/src/types/index.ts                        |  24 ++
 14 files changed, 1118 insertions(+), 1 deletion(-)
```

## Commands run
```
cd frontend && npm run lint -> pass
cd frontend && npx tsc -b -> pass
cd frontend && npm test -> pass (43 files, 252 tests)
cd frontend && npm run build -> pass (chunk size warning only)
```

## Not done / skipped
- Visual check skipped; full-page verification after wiring.

## Research used
- none

## Risks and open questions
- Search step uses the shorter spec line ("Every transaction in one list, searchable."); fuller copy awaits engineering sign-off.
- Brand-* classes (brand-600 fill, brand-50/700 notes) depend on the parallel lagoon token swap.
- Flow visual follows the spec's role="img" with aria-label, so its inner figures are not exposed to screen readers; caption and fine print are real text.

## Suggested next step
- Wire blocks into Landing.tsx and Navbar, then run the Playwright visual pass.
