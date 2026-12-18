package main

import (
	"fmt"
	"strings"

	"github.com/AntVith/FinSight/backend/internal/sms"
)

// smsProviderFake and smsProviderTwilio are the accepted SMS_PROVIDER values.
const (
	smsProviderFake   = "fake"
	smsProviderTwilio = "twilio"
)

// newSMSSenderFromEnv picks the SMS sender from SMS_PROVIDER and returns the provider name for
// logging. SMS_PROVIDER has no default: unset or empty fails loudly so the fake (which delivers
// nothing) is only ever chosen explicitly. Twilio needs all three TWILIO_* variables and fails
// when any is missing or the provider name is unknown.
// Error text names variables only, never their values.
func newSMSSenderFromEnv(getenv func(string) string) (sms.SMSSender, string, error) {
	provider := strings.ToLower(strings.TrimSpace(getenv("SMS_PROVIDER")))
	if provider == "" {
		return nil, "", fmt.Errorf("SMS_PROVIDER is required: set it to %q or %q", smsProviderFake, smsProviderTwilio)
	}

	switch provider {
	case smsProviderFake:
		return sms.NewFake(), provider, nil
	case smsProviderTwilio:
		var missing []string
		for _, name := range []string{"TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_MESSAGING_SERVICE_SID"} {
			if strings.TrimSpace(getenv(name)) == "" {
				missing = append(missing, name)
			}
		}
		if len(missing) > 0 {
			return nil, "", fmt.Errorf("SMS_PROVIDER=twilio requires %s", strings.Join(missing, ", "))
		}
		sender, err := sms.NewTwilio(sms.TwilioConfig{
			AccountSID:          strings.TrimSpace(getenv("TWILIO_ACCOUNT_SID")),
			AuthToken:           strings.TrimSpace(getenv("TWILIO_AUTH_TOKEN")),
			MessagingServiceSID: strings.TrimSpace(getenv("TWILIO_MESSAGING_SERVICE_SID")),
		})
		if err != nil {
			return nil, "", fmt.Errorf("twilio sender: %w", err)
		}
		return sender, provider, nil
	default:
		return nil, "", fmt.Errorf("SMS_PROVIDER must be %q or %q", smsProviderFake, smsProviderTwilio)
	}
}
