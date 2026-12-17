package plaid_test

import (
	"bytes"
	"context"
	"errors"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/AntVith/FinSight/backend/internal/plaid"
	"github.com/AntVith/FinSight/backend/internal/plaid/plaidtest"
)

const fakeLoginRequiredBody = `{
	"error_type": "ITEM_ERROR",
	"error_code": "ITEM_LOGIN_REQUIRED",
	"error_message": "the login details of this item have changed",
	"display_message": null,
	"request_id": "req-fake-1"
}`

func jsonHandler(status int, body string) http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_, _ = w.Write([]byte(body))
	}
}

// captureLogs redirects the standard logger and returns the buffer.
func captureLogs(t *testing.T) *bytes.Buffer {
	t.Helper()
	var buf bytes.Buffer
	log.SetOutput(&buf)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })
	return &buf
}

func assertNoToken(t *testing.T, logs *bytes.Buffer, tokens ...string) {
	t.Helper()
	for _, token := range tokens {
		if strings.Contains(logs.String(), token) {
			t.Fatalf("log output leaked a token: %q", logs.String())
		}
	}
}

func TestInitSelectsEnvironment(t *testing.T) {
	cases := []struct {
		env     string
		wantURL string
	}{
		{"sandbox", "https://sandbox.plaid.com"},
		{"production", "https://production.plaid.com"},
		{"", "https://sandbox.plaid.com"},
		{"bogus", "https://sandbox.plaid.com"},
	}
	for _, tc := range cases {
		t.Run("env="+tc.env, func(t *testing.T) {
			t.Setenv("PLAID_ENV", tc.env)
			t.Setenv("PLAID_CLIENT_ID", "fake-client-id")
			t.Setenv("PLAID_SECRET", "fake-secret")
			plaid.Init()

			// Only the config is inspected; no request is ever made.
			client := plaid.GetClient()
			if client == nil {
				t.Fatal("expected a client after Init")
			}
			servers := client.GetConfig().Servers
			if len(servers) == 0 || servers[0].URL != tc.wantURL {
				t.Fatalf("unexpected servers: %+v", servers)
			}
		})
	}
}

func TestCreateLinkTokenSuccess(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/link/token/create": jsonHandler(200, `{"link_token":"link-fake-1","expiration":"2030-01-01T00:00:00Z","request_id":"req-fake-2"}`),
	})
	logs := captureLogs(t)

	token, err := plaid.CreateLinkToken(context.Background(), "user-fake-1")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if token != "link-fake-1" {
		t.Fatalf("unexpected link token %q", token)
	}
	assertNoToken(t, logs, "link-fake-1")
}

func TestCreateLinkTokenAPIError(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/link/token/create": jsonHandler(400, fakeLoginRequiredBody),
	})
	logs := captureLogs(t)

	token, err := plaid.CreateLinkToken(context.Background(), "user-fake-1")
	if err == nil || token != "" {
		t.Fatalf("expected error and empty token, got %q, %v", token, err)
	}
	if !strings.Contains(err.Error(), "error creating link token") {
		t.Fatalf("error not wrapped: %v", err)
	}
	details, ok := plaid.ParseError(err)
	if !ok || details.Code != "ITEM_LOGIN_REQUIRED" || !details.RequiresReconnect() {
		t.Fatalf("unexpected details: ok=%v %+v", ok, details)
	}
	if !strings.Contains(logs.String(), "ITEM_LOGIN_REQUIRED") {
		t.Fatalf("expected error code in logs, got %q", logs.String())
	}
}

func TestExchangePublicToken(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/item/public_token/exchange": jsonHandler(200, `{"access_token":"access-fake-1","item_id":"item-fake-1","request_id":"req-fake-3"}`),
	})
	logs := captureLogs(t)

	accessToken, itemID, err := plaid.ExchangePublicToken(context.Background(), "public-fake-1")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if accessToken != "access-fake-1" || itemID != "item-fake-1" {
		t.Fatalf("unexpected result %q %q", accessToken, itemID)
	}
	assertNoToken(t, logs, "access-fake-1", "public-fake-1")
}

func TestExchangePublicTokenError(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/item/public_token/exchange": jsonHandler(400, fakeLoginRequiredBody),
	})
	logs := captureLogs(t)

	accessToken, itemID, err := plaid.ExchangePublicToken(context.Background(), "public-fake-1")
	if err == nil || accessToken != "" || itemID != "" {
		t.Fatalf("expected failure, got %q %q %v", accessToken, itemID, err)
	}
	if !strings.Contains(err.Error(), "error exchanging public token") {
		t.Fatalf("error not wrapped: %v", err)
	}
	assertNoToken(t, logs, "public-fake-1")
}

func TestFetchAccounts(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/accounts/get": jsonHandler(200, `{"accounts":[{"account_id":"acct-fake-1","balances":{"available":null,"current":10,"limit":null},"mask":"0000","name":"Fake Checking","official_name":null,"type":"depository","subtype":"checking"}],"item":{"item_id":"item-fake-1","webhook":null,"error":null,"available_products":[],"billed_products":[],"consent_expiration_time":null,"update_type":"background"},"request_id":"req-fake-4"}`),
	})
	logs := captureLogs(t)

	accounts, err := plaid.FetchAccounts(context.Background(), "access-fake-1")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(accounts) != 1 || accounts[0].GetAccountId() != "acct-fake-1" {
		t.Fatalf("unexpected accounts: %+v", accounts)
	}
	assertNoToken(t, logs, "access-fake-1")
}

func TestFetchAccountsError(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/accounts/get": jsonHandler(400, fakeLoginRequiredBody),
	})
	logs := captureLogs(t)

	accounts, err := plaid.FetchAccounts(context.Background(), "access-fake-1")
	if err == nil || accounts != nil {
		t.Fatalf("expected failure, got %v %v", accounts, err)
	}
	if !strings.Contains(err.Error(), "error fetching accounts") {
		t.Fatalf("error not wrapped: %v", err)
	}
	assertNoToken(t, logs, "access-fake-1")
}

func TestGetClientReturnsInitializedClient(t *testing.T) {
	plaidtest.New(t, nil)
	if plaid.GetClient() == nil {
		t.Fatal("expected non-nil client")
	}
}

func TestDescribeErrorNonAPIError(t *testing.T) {
	if got := plaid.DescribeError(errors.New("dial timeout")); got != "dial timeout" {
		t.Fatalf("unexpected description %q", got)
	}
}

func TestParseErrorRejectsNonPlaidErrors(t *testing.T) {
	if _, ok := plaid.ParseError(errors.New("plain")); ok {
		t.Fatal("plain error must not parse")
	}

	// A non-JSON API body makes the SDK's envelope decode fail.
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/accounts/get": jsonHandler(502, `<html>bad gateway</html>`),
	})
	captureLogs(t)
	_, err := plaid.FetchAccounts(context.Background(), "access-fake-1")
	if err == nil {
		t.Fatal("expected error")
	}
	if _, ok := plaid.ParseError(err); ok {
		t.Fatal("non-JSON body must not parse as a Plaid error")
	}
	if plaid.DescribeError(err) == "" {
		t.Fatal("expected a fallback description")
	}
}

func TestRequiresReconnect(t *testing.T) {
	cases := map[string]bool{
		"ITEM_LOGIN_REQUIRED":   true,
		"INVALID_ACCESS_TOKEN":  true,
		"ITEM_NOT_FOUND":        true,
		"INTERNAL_SERVER_ERROR": false,
		"":                      false,
	}
	for code, want := range cases {
		if got := (plaid.ErrorDetails{Code: code}).RequiresReconnect(); got != want {
			t.Errorf("code %q: got %v want %v", code, got, want)
		}
	}
}

type recordingReporter struct {
	failures []string
}

func (r *recordingReporter) Helper() {}

func (r *recordingReporter) Errorf(format string, args ...any) {
	r.failures = append(r.failures, format)
}

func TestGuardTransportRejectsNonLoopback(t *testing.T) {
	reporter := &recordingReporter{}
	guard := plaidtest.GuardTransport(reporter)

	req := httptest.NewRequest(http.MethodGet, "https://sandbox.plaid.com/accounts/get", nil)
	resp, err := guard.RoundTrip(req)
	if err == nil || resp != nil {
		t.Fatalf("expected rejection, got %v %v", resp, err)
	}
	if len(reporter.failures) != 1 {
		t.Fatalf("expected the guard to flag the test, got %d reports", len(reporter.failures))
	}
}
