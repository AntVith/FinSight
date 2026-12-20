# product: account-settings-review

- Role: product
- Task: Review agent/account-settings against docs/specs/account-settings.md AC 1-16. Verdict: CHANGES
- Branch: agent/account-settings
- Commit SHA(s): pending: committed by CEO
- Status: done

## Files changed
```
ledger/entries/20261220-120000-product-account-settings-review.md (this entry only; no source edited)
```

## Commands run
```
none (Read/Grep only; no Bash available)
```

## Not done / skipped
- Did not execute tests, Go tests, or openapi diff (AC 10, 12, 15, 16 not verified by me).

## Research used
- none

## Risks and open questions
- Connect.tsx:24 now navigates to /account/banks (spec Open question 5, Plaid gate); confirm human approval.
- Legal copy gaps: no AI/Claude mention, no stored-data list, no "how to turn consents off" on Terms/Privacy pages.
- Privacy tab lacks terms version/date and links to /terms and /privacy.
- Banner text differs from spec wording (acceptable if CEO accepts).

## Suggested next step
- Implementer addresses numbered CHANGES, then re-review.
