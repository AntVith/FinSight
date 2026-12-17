# product: insight-history

- Role: product
- Task: Write feature spec for insight history and month-over-month trends
- Branch: agent/product-roadmap
- Commit SHA(s): f6134d8
- Status: done

## Files changed
```
 docs/specs/insight-history.md | 68 +++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 68 insertions(+)
```

## Commands run
```
none (no Bash available)
```

## Not done / skipped
- None. Spec not committed, per instruction.

## Research used
- none (read product-roadmap-options.md, migration 001 insights table, and the /api/insights section of openapi.yaml directly)

## Risks and open questions
- Human gates: migration, financial-data reads, Claude prompt handling.
- Open: retention, transfers and income treatment, pending transactions, cadence, month-to-date display (defaults recommended in spec).
- Shared with sibling specs: one consistent monthly category totals query.

## Suggested next step
- Human approves gates and open-question defaults, then engineering plans from the spec.
