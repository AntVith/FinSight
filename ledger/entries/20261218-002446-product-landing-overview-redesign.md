# product: landing-overview-redesign

- Role: product
- Task: Spec and static mockups for landing page rework, Overview net worth and budgets, and Spending by month chart redesign
- Branch: agent/landing-overview-redesign
- Commit SHA(s): CEO fills after commit
- Status: done

## Files changed
```
CEO fills after commit. Files written:
docs/specs/landing-overview-redesign.md
docs/specs/mockups/landing-overview-redesign/landing.html
docs/specs/mockups/landing-overview-redesign/landing-mobile.html
docs/specs/mockups/landing-overview-redesign/overview.html
ledger/entries/20261218-002446-product-landing-overview-redesign.md
```

## Commands run
```
none (no Bash available; only Read, Grep, Glob, Write)
```

## Not done / skipped
- Mockups not opened in a browser or screenshotted (no Bash); layout unverified visually.
- Did not confirm transactions carry an account reference (needed for net worth derivation); flagged for engineering.

## Research used
- none (answered directly by Grep: migrations 001 to 005 have no balance history; only accounts.balance_current)

## Risks and open questions
- Human gate: balance snapshot table would be a DB migration; presented as Option B, not assumed.
- No new dependencies planned.
- 5 open questions in the spec with recommended answers.

## Suggested next step
- Human answers open questions 1 to 5, then engineering-manager implements from the spec.
