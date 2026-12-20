# impl: account-docs

- Role: impl
- Task: README documents /account routes, public /terms and /privacy, redirect, PUT /api/profile fields, Register change (Step 7, AC15)
- Branch: agent/account-settings
- Commit SHA(s): 60e06f9
- Status: done

## Files changed
```
 README.md | 18 ++++++++++++++++--
 1 file changed, 16 insertions(+), 2 deletions(-)
```

## Commands run
```
git diff --stat fe75bd7687a89e0312714ea777efec572f19a99d..HEAD -> shown above
Cross-checked routes against frontend/src/App.tsx and openapi.yaml /api/profile against profile_handlers.go (read only) -> match
```

## Not done / skipped
- No tests (docs only). openapi.yaml not edited, no gap found.

## Research used
- none

## Risks and open questions
- Security tab is described only by name; its content is a placeholder in the view.

## Suggested next step
- Final review and verification.
