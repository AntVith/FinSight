// Package plaidtest provides test support for code that calls Plaid. It runs a
// loopback fake server and refuses any request that would leave the machine.
package plaidtest

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/AntVith/FinSight/backend/internal/plaid"
	sdk "github.com/plaid/plaid-go/v20/plaid"
)

// Reporter is the subset of testing.TB the host guard needs to flag a violation.
type Reporter interface {
	Helper()
	Errorf(format string, args ...any)
}

type guardTransport struct {
	reporter Reporter
	inner    http.RoundTripper
}

// RoundTrip rejects every request whose host is not a loopback address.
func (guard guardTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	guard.reporter.Helper()
	switch req.URL.Hostname() {
	case "127.0.0.1", "localhost", "::1":
		return guard.inner.RoundTrip(req)
	default:
		guard.reporter.Errorf("plaidtest: blocked request to non-loopback host %q", req.URL.Hostname())
		return nil, fmt.Errorf("plaidtest: blocked non-loopback host %q", req.URL.Hostname())
	}
}

// GuardTransport returns a RoundTripper that fails the test and errors on any
// non-loopback host. Use it to wrap http.DefaultTransport swaps.
func GuardTransport(t Reporter) http.RoundTripper {
	return guardTransport{reporter: t, inner: http.DefaultTransport}
}

// New starts a loopback fake Plaid server serving routes (keyed by URL path),
// initializes the plaid package with fake sandbox credentials, and points the
// client at the fake behind the host guard. Cleanup restores the client config
// and closes the server.
func New(t *testing.T, routes map[string]http.HandlerFunc) *httptest.Server {
	t.Helper()
	t.Setenv("PLAID_ENV", "sandbox")
	t.Setenv("PLAID_CLIENT_ID", "fake-client-id")
	t.Setenv("PLAID_SECRET", "fake-secret")

	mux := http.NewServeMux()
	for path, handler := range routes {
		mux.HandleFunc(path, handler)
	}
	server := httptest.NewServer(mux)

	plaid.Init()
	config := plaid.GetClient().GetConfig()
	previousServers := config.Servers
	previousHTTPClient := config.HTTPClient
	config.Servers = sdk.ServerConfigurations{{URL: server.URL}}
	config.HTTPClient = &http.Client{Transport: GuardTransport(t)}

	t.Cleanup(func() {
		config.Servers = previousServers
		config.HTTPClient = previousHTTPClient
		server.Close()
	})
	return server
}
