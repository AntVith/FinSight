# eng: review-landing

- Role: eng
- Task: review landing commits after the chrome merge against docs/specs/landing-redesign.md
- Branch: agent/landing-redesign
- Commit SHA(s): reviewed up to c47c4ab
- Status: done

## Files changed
```
(ledger entry only; reviewed range c50c6db..c47c4ab)
```

## Commands run
```
npm run lint -> pass
npx tsc -b -> pass
npm test -> pass (48 files, 295 tests)
npm run build -> pass (chunk size warning only)
vitest --coverage: LandingCta 100%, LandingTour 97.7%, Landing.tsx 100% lines
```

## Verdict
APPROVE. Demo flow uses only useAuthenticatedSession; nothing under src/auth, src/context, src/api or package.json changed. No em-dashes; sandbox wording only in footer and Banks FAQ (test enforces).

## Risks and open questions
- Branch lacks the later agent/theme-chrome commits (556a2b6): sticky sub-header, focusHeading, fixed navbar height. Merge theme-chrome tip before the PR or the diff reverts them.
- Footer and FAQ test-bank lines are spec-approved; Security "Encrypted tokens" claim not independently verified in backend.

## Suggested next step
- Merge origin theme-chrome tip, rerun checks, then QA.
