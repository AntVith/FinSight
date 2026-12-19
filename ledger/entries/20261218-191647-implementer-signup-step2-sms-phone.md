# impl: signup-step2-sms-phone

- Role: impl
- Task: Step 2 of signup-phone-2fa: SMSSender (fake, Twilio over net/http) and phone normalization/masking
- Branch: agent/signup-phone-2fa
- Commit SHA(s): c125859
- Status: done

## Files changed
```
 backend/go.mod                      |   4 +-
 backend/go.sum                      |  15 ++-
 backend/internal/phone/e164.go      |  81 ++++++++++++++++
 backend/internal/phone/e164_test.go |  97 +++++++++++++++++++
 backend/internal/sms/fake.go        |  58 +++++++++++
 backend/internal/sms/sender.go      |  10 ++
 backend/internal/sms/sms_test.go    | 187 ++++++++++++++++++++++++++++++++++++
 backend/internal/sms/twilio.go      |  87 +++++++++++++++++
 8 files changed, 536 insertions(+), 3 deletions(-)
```
(start SHA 223dd98, diff limited to my files; sibling commits share the branch)

## Commands run
```
cd backend && go build ./... -> pass
cd backend && gofmt -l . -> pass (empty)
cd backend && go vet ./... -> pass
go test ./internal/sms ./internal/phone -cover -> pass (sms 97.9%, phone 100%)
cd backend && go test ./... -> FAIL only internal/auth (Scan 8 vs 20 args), caused by sibling's uncommitted users.go edit, not my files
coverage total: 70.8% (covdata tool missing locally; new packages fully covered)
```

## Not done / skipped
- .env.example untouched (step 4). Env var names for step 4: SMS_PROVIDER, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_MESSAGING_SERVICE_SID.

## Research used
- none

## Risks and open questions
- libphonenumber rejects +15555550100 (555 area code), so spec AC 5 example is not valid; tests use +12125550100 (reserved fictional range) for equivalence of spaced/dashed forms.
- US/CA metadata reports numbers as fixed-or-mobile, so landline rejection and VoIP flag are effectively inert there; tested via an injectable numberType. Unknown types are allowed.
- go get also upgraded transitive golang.org/x/text to 0.23.0 and google.golang.org/protobuf to 1.36.11.

## Suggested next step
- Step 3 auth service consumes sms.SMSSender and phone.Normalize/Mask.
