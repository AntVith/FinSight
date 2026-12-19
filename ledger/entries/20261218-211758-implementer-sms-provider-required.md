# impl: sms-provider-required

- Role: impl
- Task: make SMS_PROVIDER required with no default; unset or empty fails boot
- Branch: agent/signup-phone-2fa
- Commit SHA(s): 340257d
- Status: done

## Files changed
```
 README.md                        |  3 ++-
 backend/.env.example             |  5 +++--
 backend/cmd/sms_provider.go      |  9 +++++----
 backend/cmd/sms_provider_test.go | 16 ++++++++++++++--
 4 files changed, 24 insertions(+), 9 deletions(-)
```
(start SHA 1459da6)

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l . -> pass (no output)
cd backend && go vet ./... -> pass
cd backend && go test ./... -> pass (all packages ok)
go test ./cmd/ -cover -> pass, cmd 31.9% (new branch covered by tests; no statements added net)
```

## Not done / skipped
- No CI, Dockerfile, railway or script sets or boots with SMS_PROVIDER, so none edited. seeddemo and tests do not read SMS_PROVIDER.

## Research used
- none

## Risks and open questions
- Railway env must now set SMS_PROVIDER=twilio (plus TWILIO_* vars) or the deploy will fail to boot. Human action.

## Suggested next step
- Human sets SMS_PROVIDER on Railway and local backend/.env before next boot.
