# product: signup-phone-2fa

- Role: product
- Task: Revised spec after scope change: email stays unique, field-by-field fintech signup research, SMS 2FA workflow
- Branch: agent/signup-phone-2fa
- Commit SHA(s): 3f49d70
- Status: done

## Files changed
```
 docs/specs/signup-phone-2fa.md                     | 169 +++++++++++++++++++++
 .../20261218-174027-product-signup-phone-2fa.md    |  33 ++++
 2 files changed, 202 insertions(+)
```

## Commands run
```
none (no Bash available; Read, Grep, Glob, WebSearch only)
```

## Not done / skipped
- Per-app signup requirements (Chase, Robinhood, Cash App, Credit Karma, Monarch, YNAB) were not confirmed by search; the table attributions are general knowledge and marked unverified in the spec.
- First draft assumed phone uniqueness; it was fully rewritten after the scope change (phone not unique).
- internal/auth source read only by signature; deeper lookups in Open question 13.

## Research used
- Web search: US CIP/KYC baseline is name, DOB, address, ID number for account-opening institutions; fintechs often verify SSN last four first. NIST SP 800-63B-4 lists SMS as restricted (section numbers unconfirmed).

## Risks and open questions
- Human gates: migration, auth code, env vars/secrets (SMS provider), dependencies, Railway env.
- 13 open questions with defaults in the spec.

## Suggested next step
- Human answers open questions 1 to 3 and 5; then engineering-manager plans.

## Follow-up revision
- Human decided to store the date of birth, not an age bracket. CEO edited the spec directly (docs only), commit d820596. No commands run beyond grep checks.
