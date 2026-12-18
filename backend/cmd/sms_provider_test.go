package main

import (
	"strings"
	"testing"

	"github.com/AntVith/FinSight/backend/internal/sms"
)

func envFrom(values map[string]string) func(string) string {
	return func(key string) string { return values[key] }
}

func TestSMSProviderUnsetFailsBoot(t *testing.T) {
	for _, env := range []map[string]string{{}, {"SMS_PROVIDER": ""}, {"SMS_PROVIDER": "  "}} {
		sender, _, err := newSMSSenderFromEnv(envFrom(env))
		if err == nil || sender != nil {
			t.Fatalf("unset SMS_PROVIDER must fail without falling back to the fake, env %v", env)
		}
		if !strings.Contains(err.Error(), "SMS_PROVIDER") || !strings.Contains(err.Error(), "fake") || !strings.Contains(err.Error(), "twilio") {
			t.Fatalf("error should name the variable and allowed values: %v", err)
		}
	}
}

func TestSMSProviderExplicitFake(t *testing.T) {
	for _, raw := range []string{"fake", " FAKE "} {
		sender, name, err := newSMSSenderFromEnv(envFrom(map[string]string{"SMS_PROVIDER": raw}))
		if err != nil || name != "fake" {
			t.Fatalf("SMS_PROVIDER=%q: name %q err %v", raw, name, err)
		}
		if _, isFake := sender.(*sms.Fake); !isFake {
			t.Fatalf("expected the fake sender, got %T", sender)
		}
	}
}

func TestSMSProviderTwilioRequiresAllVariables(t *testing.T) {
	complete := map[string]string{
		"SMS_PROVIDER":                 "twilio",
		"TWILIO_ACCOUNT_SID":           "fake-sid-value",
		"TWILIO_AUTH_TOKEN":            "fake-token-value",
		"TWILIO_MESSAGING_SERVICE_SID": "fake-service-value",
	}
	sender, name, err := newSMSSenderFromEnv(envFrom(complete))
	if err != nil || name != "twilio" {
		t.Fatalf("complete config: name %q err %v", name, err)
	}
	if _, isTwilio := sender.(*sms.Twilio); !isTwilio {
		t.Fatalf("expected the twilio sender, got %T", sender)
	}

	for _, missingKey := range []string{"TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_MESSAGING_SERVICE_SID"} {
		partial := map[string]string{}
		for key, value := range complete {
			if key != missingKey {
				partial[key] = value
			}
		}
		sender, _, err := newSMSSenderFromEnv(envFrom(partial))
		if err == nil || sender != nil {
			t.Fatalf("missing %s must fail without falling back to the fake", missingKey)
		}
		if !strings.Contains(err.Error(), missingKey) {
			t.Fatalf("error should name %s: %v", missingKey, err)
		}
		for _, value := range complete {
			if value != "twilio" && strings.Contains(err.Error(), value) {
				t.Fatalf("error leaked a configured value: %v", err)
			}
		}
	}
}

func TestSMSProviderRejectsUnknownName(t *testing.T) {
	if sender, _, err := newSMSSenderFromEnv(envFrom(map[string]string{"SMS_PROVIDER": "twilo"})); err == nil || sender != nil {
		t.Fatal("a misspelled provider must not fall back to the fake")
	}
}
