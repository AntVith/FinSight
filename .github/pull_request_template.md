## Summary
<!-- What changed and why, in a few lines. -->

## Spec
<!-- docs/specs/<slug>.md, or "none (bugfix/chore)" -->

## Ledger entries
<!-- ledger/entries/... files added in this PR -->

## Tests run
<!-- Paste exact commands and the last lines of output. -->
```
```

## Human-gate items touched
- [ ] DB migrations or schema
- [ ] Dependencies added or major-upgraded
- [ ] Env vars or secrets
- [ ] Deploy config (vercel.json, railway, Dockerfile, CI workflows)
- [ ] Auth or payments
- [ ] None

## Vercel preview
<!-- Preview URL, or "n/a" -->

## Checklist
- [ ] Targets `dev`, not `main`
- [ ] `go build ./...` and `npm run build` pass (for areas touched)
- [ ] No new lint errors
- [ ] No secrets, PII, or internal URLs in diff, commits, or this description
- [ ] No debug logging or commented-out code
- [ ] `backend/openapi.yaml` / `README.md` updated if a route, auth flow, or migration changed
