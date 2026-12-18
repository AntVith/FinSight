# product: landing-overview-redesign

- Role: product
- Task: Spec and static mockups for landing page rework, Overview net worth and budgets, and Spending by month chart redesign
- Branch: agent/landing-overview-redesign
- Commit SHA(s): ea762ca (start d399207)
- Status: done

## Files changed
```
docs/specs/landing-overview-redesign.md | 132 +++
 .../landing-overview-redesign/landing-mobile.html | 75 +++
 .../mockups/landing-overview-redesign/landing.html | 176 +++
 .../landing-overview-redesign/overview.html | 163 +++
 ledger entry | 37 +++
 5 files changed, 583 insertions(+)
```

## Commands run
```
none by product (no Bash). CEO rendered the three mockups with Playwright at 1280 and 390 wide: no horizontal overflow, 0 em-dashes in spec or mockups.
```

## Not done / skipped
- Mockups were not viewed by product; CEO viewed landing and overview screenshots.
- Did not confirm transactions carry an account reference (needed for net worth derivation); flagged for engineering.

## Research used
- none (answered directly by Grep: migrations 001 to 005 have no balance history; only accounts.balance_current)

## Risks and open questions
- Human gate: balance snapshot table would be a DB migration; presented as Option B, not assumed.
- No new dependencies planned.
- 5 open questions in the spec with recommended answers.

## Suggested next step
- Human answers open questions 1 to 5, then engineering-manager implements from the spec.
