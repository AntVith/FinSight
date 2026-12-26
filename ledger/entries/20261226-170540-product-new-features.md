# product: new-features

- Role: product
- Task: Spec five demo-friendly features (ask-finsight, money-story, money-river, money-weather, time-machine)
- Branch: agent/feature-backlog-specs
- Commit SHA(s): pending: committed by CEO
- Status: done

## Files changed
```
docs/specs/ask-finsight.md
docs/specs/money-story.md
docs/specs/money-river.md
docs/specs/money-weather.md
docs/specs/time-machine.md
ledger/entries/20261226-170540-product-new-features.md
(written; no Bash, so no diff stat)
```

## Commands run
```
none (product role has no Bash)
```

## Not done / skipped
- Engineering architecture sections (engineering to append).

## Research used
- none

## Risks and open questions
- Sandbox history depth and income rows are assumed, not verified; check before building money-river and money-weather.
- ask-finsight, money-story and money-weather need financial-data approval; confirm whether it also applies to the two frontend-only features.
- Open questions are listed in each spec.

## Suggested next step
- Engineering appends architecture, then the human picks the build order.
