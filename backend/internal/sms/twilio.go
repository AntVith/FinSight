package sms

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const (
	twilioBaseURL = "https://api.twilio.com"
	twilioTimeout = 10 * time.Second
)

// TwilioConfig holds Twilio credentials; the caller loads them from the environment.
type TwilioConfig struct {
	AccountSID          string
	AuthToken           string
	MessagingServiceSID string
	// BaseURL overrides the API host, for tests only. Empty means Twilio production.
	BaseURL string
	// HTTPClient overrides the default client (10s timeout), for tests only.
	HTTPClient *http.Client
}

// Twilio sends SMS through the Twilio Messages API using plain net/http.
type Twilio struct {
	cfg    TwilioConfig
	client *http.Client
}

// NewTwilio validates cfg and returns a sender.
func NewTwilio(cfg TwilioConfig) (*Twilio, error) {
	if cfg.AccountSID == "" || cfg.AuthToken == "" || cfg.MessagingServiceSID == "" {
		return nil, errors.New("sms: twilio: account sid, auth token and messaging service sid are required")
	}
	if cfg.BaseURL == "" {
		cfg.BaseURL = twilioBaseURL
	}
	client := cfg.HTTPClient
	if client == nil {
		client = &http.Client{Timeout: twilioTimeout}
	}
	return &Twilio{cfg: cfg, client: client}, nil
}

// Send posts the message to Twilio. Errors carry the HTTP status and the masked number only.
func (t *Twilio) Send(ctx context.Context, toE164, body string) error {
	form := url.Values{}
	form.Set("To", toE164)
	form.Set("MessagingServiceSid", t.cfg.MessagingServiceSID)
	form.Set("Body", body)

	endpoint := fmt.Sprintf("%s/2010-04-01/Accounts/%s/Messages.json", strings.TrimRight(t.cfg.BaseURL, "/"), url.PathEscape(t.cfg.AccountSID))
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return fmt.Errorf("sms: twilio: build request: %w", errors.New("invalid request"))
	}
	req.SetBasicAuth(t.cfg.AccountSID, t.cfg.AuthToken)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := t.client.Do(req)
	if err != nil {
		// url.Error embeds the request URL (account SID) and the transport cause; keep only the cause kind.
		if ctxErr := ctx.Err(); ctxErr != nil {
			return fmt.Errorf("sms: twilio: send to %s: %w", maskTo(toE164), ctxErr)
		}
		return fmt.Errorf("sms: twilio: send to %s: request failed", maskTo(toE164))
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return fmt.Errorf("sms: twilio: send to %s: unexpected status %d", maskTo(toE164), resp.StatusCode)
	}
	return nil
}

// maskTo keeps the last four digits; duplicated from the phone package to avoid a dependency edge.
func maskTo(e164 string) string {
	if len(e164) < 4 {
		return "***"
	}
	return "***" + e164[len(e164)-4:]
}
