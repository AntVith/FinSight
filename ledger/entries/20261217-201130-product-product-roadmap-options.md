# product: product-roadmap-options

- Role: product
- Task: Assess current FinSight product state and rank 5 next-feature options
- Branch: agent/product-roadmap
- Commit SHA(s): 6346037
- Status: done

## Files changed
```
 docs/specs/product-roadmap-options.md | 92 +++++++++++++++++++++++++++++++++++
 1 file changed, 92 insertions(+)
```

## Commands run
```
none (no Bash available; read-only inspection via Read, Grep, Glob)
```

## Not done / skipped
- Did not read every handler or component in full; sizing is from code skimming, not a spike.

## Research used
- none (answered directly with Read and Grep)

## Risks and open questions
- All options touch financial data (human approval). Options 1 to 3 likely need migrations; option 5 touches auth and Plaid.
- Open questions are listed in the spec.

## Suggested next step
- Human picks from the top 3, then a per-feature spec is written.
