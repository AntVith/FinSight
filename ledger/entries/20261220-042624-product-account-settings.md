# product: account-settings

- Role: product
- Task: Write the spec for the Account settings area (tabs, moves, signup consent change, terms pages)
- Branch: agent/account-settings
- Commit SHA(s): pending: committed by CEO
- Status: done

## Files changed
```
docs/specs/account-settings.md (new)
ledger/entries/20261220-042624-product-account-settings.md (new)
git diff --stat cb9895c..8a97e3a: 2 files changed, 162 insertions(+). Spec commit: 8a97e3a.
```

## Commands run
```
none (no Bash; read-only Read and Grep, then Write)
```

## Not done / skipped
- Did not read backend handlers; whether PUT /api/profile accepts name and phone is an open question.

## Research used
- none

## Risks and open questions
- Default-on consent is a compliance grey area; recommended personalization ON, marketing OFF.
- Possible human gates: auth handler (register consent defaults), Plaid Connect return route, any migration for v1.1 items.

## Suggested next step
- Human answers open questions 1, 3, 4, 5; then engineering-manager plans.
