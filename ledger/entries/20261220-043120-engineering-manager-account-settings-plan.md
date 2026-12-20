# eng: account-settings-plan

- Role: eng
- Task: plan mode, implementation plan for docs/specs/account-settings.md
- Branch: agent/account-settings
- Commit SHA(s): none (plan returned in report; docs/plans/ does not exist so no plan file written)
- Status: done

## Files changed
```
none besides this entry (start sha 453823a)
```

## Commands run
```
none (read-only research with grep and file reads)
```

## Not done / skipped
- No plan file: docs/plans/ convention absent.

## Research used
- Open question 8 answered from code: PUT /api/profile (backend/api/profile_handlers.go:104-112) accepts no names, phone, or marketing_consent.

## Risks and open questions
- termsVersion is hardcoded "v1-sandbox" in backend/internal/auth/register.go:15 (auth gate to change).

## Suggested next step
- Human approves the one-line termsVersion change; CEO spawns steps 1 and 3 in parallel.
