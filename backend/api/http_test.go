package api

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	plaidsdk "github.com/plaid/plaid-go/v20/plaid"

	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
)

// newTestRouter builds the real router with a throwaway JWT secret generated per test.
func newTestRouter(t *testing.T) http.Handler {
	t.Helper()
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		t.Fatalf("generate secret: %v", err)
	}
	t.Setenv("JWT_SECRET", hex.EncodeToString(raw))
	t.Setenv("ACCESS_TOKEN_TTL_SECONDS", "")
	t.Setenv("REFRESH_TOKEN_TTL_SECONDS", "")
	t.Setenv("AUTH_BCRYPT_COST", "4")
	service, err := finsightAuth.NewFromEnv()
	if err != nil {
		t.Fatalf("NewFromEnv: %v", err)
	}
	return NewRouter(service)
}

// send issues a request from a caller-chosen IP so per-IP limiters do not leak between tests.
var uniqueTestIPCounter atomic.Uint32

// uniqueTestIP returns an address never handed out before in this process, so
// tests that exhaust the package-level limiters stay repeatable under -count.
func uniqueTestIP() string {
	n := uniqueTestIPCounter.Add(1)
	return fmt.Sprintf("10.3.%d.%d", (n-1)/250, (n-1)%250+1)
}

func send(handler http.Handler, method, path, body, ip string, headers map[string]string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(method, path, strings.NewReader(body))
	request.Header.Set("X-Real-IP", ip)
	for key, value := range headers {
		request.Header.Set(key, value)
	}
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, request)
	return recorder
}

func errorMessage(t *testing.T, recorder *httptest.ResponseRecorder) string {
	t.Helper()
	var payload map[string]string
	if err := json.Unmarshal(recorder.Body.Bytes(), &payload); err != nil {
		t.Fatalf("expected JSON body, got %q: %v", recorder.Body.String(), err)
	}
	return payload["error"]
}

func TestHealthIsPublic(t *testing.T) {
	router := newTestRouter(t)
	recorder := send(router, http.MethodGet, "/api/health", "", "10.0.0.1", nil)
	if recorder.Code != http.StatusOK || !strings.Contains(recorder.Body.String(), `"status":"ok"`) {
		t.Fatalf("unexpected health response: %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestProtectedRoutesRejectMissingBearerToken(t *testing.T) {
	router := newTestRouter(t)
	routes := []struct{ method, path string }{
		{http.MethodGet, "/api/link/token"},
		{http.MethodPost, "/api/link/exchange"},
		{http.MethodPost, "/api/transactions/sync"},
		{http.MethodGet, "/api/insights"},
		{http.MethodGet, "/api/transactions"},
		{http.MethodGet, "/api/items"},
		{http.MethodGet, "/api/accounts"},
	}
	for _, route := range routes {
		t.Run(route.method+" "+route.path, func(t *testing.T) {
			recorder := send(router, route.method, route.path, "", "10.0.0.2", nil)
			if recorder.Code != http.StatusUnauthorized {
				t.Fatalf("expected 401, got %d", recorder.Code)
			}
			recorder = send(router, route.method, route.path, "", "10.0.0.2", map[string]string{"Authorization": "Bearer not-a-real-token"})
			if recorder.Code != http.StatusUnauthorized {
				t.Fatalf("expected 401 for invalid token, got %d", recorder.Code)
			}
		})
	}
}

func TestCorsAllowsConfiguredOriginAndAnswersPreflight(t *testing.T) {
	original := configuredCorsOriginAllowlist
	configuredCorsOriginAllowlist = map[string]bool{"https://app.example.test": true}
	t.Cleanup(func() { configuredCorsOriginAllowlist = original })
	router := newTestRouter(t)

	allowed := send(router, http.MethodOptions, "/api/health", "", "10.0.0.3", map[string]string{"Origin": "https://app.example.test"})
	if allowed.Code != http.StatusOK || allowed.Header().Get("Access-Control-Allow-Origin") != "https://app.example.test" {
		t.Fatalf("expected preflight to be allowed, got %d %q", allowed.Code, allowed.Header().Get("Access-Control-Allow-Origin"))
	}
	if allowed.Header().Get("Vary") != "Origin" {
		t.Fatal("expected Vary: Origin")
	}

	denied := send(router, http.MethodGet, "/api/health", "", "10.0.0.3", map[string]string{"Origin": "https://evil.example.test"})
	if denied.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("unlisted origin must not be echoed")
	}
	if denied.Code != http.StatusOK {
		t.Fatalf("non-preflight request should still reach the handler, got %d", denied.Code)
	}
}

func TestBuildCorsOriginAllowlistFromEnv(t *testing.T) {
	t.Setenv("ALLOWED_ORIGINS", "")
	defaults := buildCorsOriginAllowlistFromEnv()
	if !defaults["http://localhost:5173"] || len(defaults) != 4 {
		t.Fatalf("unexpected development fallback: %v", defaults)
	}

	t.Setenv("ALLOWED_ORIGINS", " https://a.example.test, ,https://b.example.test ")
	configured := buildCorsOriginAllowlistFromEnv()
	if len(configured) != 2 || !configured["https://a.example.test"] || !configured["https://b.example.test"] {
		t.Fatalf("unexpected configured allowlist: %v", configured)
	}
	if configured["http://localhost:5173"] {
		t.Fatal("localhost fallback must not apply when ALLOWED_ORIGINS is set")
	}
}

func TestRegistrationEnabledFromEnv(t *testing.T) {
	cases := map[string]bool{"": true, "true": true, " YES ": true, "1": true, "false": false, "0": false, "no": false}
	for value, want := range cases {
		t.Setenv("REGISTRATION_ENABLED", value)
		if got := registrationEnabledFromEnv(); got != want {
			t.Fatalf("REGISTRATION_ENABLED=%q: expected %v, got %v", value, want, got)
		}
	}
}

func TestRegisterValidation(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "true")
	router := newTestRouter(t)
	cases := []struct {
		name    string
		body    string
		wantMsg string
	}{
		{"malformed json", `{`, "invalid request body"},
		{"missing fields", `{"email":" ","password":""}`, "email and password are required"},
		{"short password", `{"email":"a@example.test","password":"short","first_name":"Fake","last_name":"Person","date_of_birth":"1990-04-12","terms_accepted":true}`, "password must be at least"},
		{"terms not accepted", `{"email":"a@example.test","password":"fake-password-123","first_name":"Fake","last_name":"Person","date_of_birth":"1990-04-12"}`, "terms must be accepted"},
		{"blank name", `{"email":"a@example.test","password":"fake-password-123","first_name":" ","last_name":"Person","date_of_birth":"1990-04-12","terms_accepted":true}`, "first and last name are required"},
		{"future date of birth", `{"email":"a@example.test","password":"fake-password-123","first_name":"Fake","last_name":"Person","date_of_birth":"2999-01-01","terms_accepted":true}`, "enter a valid date of birth"},
		{"invalid phone", `{"email":"a@example.test","password":"fake-password-123","first_name":"Fake","last_name":"Person","date_of_birth":"1990-04-12","terms_accepted":true,"phone":"123"}`, "enter a valid US or Canadian phone number"},
		{"oversized body", `{"email":"` + strings.Repeat("a", 70<<10) + `"}`, "invalid request body"},
	}
	for index, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			recorder := send(router, http.MethodPost, "/api/auth/register", tc.body, "10.1.0."+string(rune('1'+index)), nil)
			if recorder.Code != http.StatusBadRequest || !strings.Contains(errorMessage(t, recorder), tc.wantMsg) {
				t.Fatalf("expected 400 containing %q, got %d %s", tc.wantMsg, recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestRegisterDisabledReturnsForbidden(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "false")
	router := newTestRouter(t)
	recorder := send(router, http.MethodPost, "/api/auth/register", `{}`, "10.2.0.1", nil)
	if recorder.Code != http.StatusForbidden {
		t.Fatalf("expected 403, got %d", recorder.Code)
	}
}

func TestRegisterIsRateLimitedPerIP(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "false")
	router := newTestRouter(t)
	limitedIP, otherIP := uniqueTestIP(), uniqueTestIP()
	for attempt := 1; attempt <= 5; attempt++ {
		if recorder := send(router, http.MethodPost, "/api/auth/register", `{}`, limitedIP, nil); recorder.Code != http.StatusForbidden {
			t.Fatalf("attempt %d: expected 403, got %d", attempt, recorder.Code)
		}
	}
	blocked := send(router, http.MethodPost, "/api/auth/register", `{}`, limitedIP, nil)
	if blocked.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 on the sixth attempt, got %d", blocked.Code)
	}
	other := send(router, http.MethodPost, "/api/auth/register", `{}`, otherIP, nil)
	if other.Code != http.StatusForbidden {
		t.Fatalf("a different IP must not be limited, got %d", other.Code)
	}
}

func TestLoginRefreshLogoutValidation(t *testing.T) {
	router := newTestRouter(t)
	cases := []struct {
		name     string
		path     string
		body     string
		wantCode int
		wantMsg  string
	}{
		{"login malformed", "/api/auth/login", `{`, http.StatusBadRequest, "invalid request body"},
		{"login missing fields", "/api/auth/login", `{"email":"a@example.test"}`, http.StatusBadRequest, "email and password are required"},
		{"refresh malformed", "/api/auth/refresh", `{`, http.StatusBadRequest, "invalid request body"},
		{"refresh blank token", "/api/auth/refresh", `{"refresh_token":" "}`, http.StatusUnauthorized, "invalid refresh token"},
		{"logout malformed", "/api/auth/logout", `{`, http.StatusBadRequest, "invalid request body"},
		{"logout blank token", "/api/auth/logout", `{}`, http.StatusBadRequest, "refresh_token is required"},
	}
	for index, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			recorder := send(router, http.MethodPost, tc.path, tc.body, "10.4.0."+string(rune('1'+index)), nil)
			if recorder.Code != tc.wantCode || errorMessage(t, recorder) != tc.wantMsg {
				t.Fatalf("expected %d %q, got %d %s", tc.wantCode, tc.wantMsg, recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestHandlersRejectRequestsWithoutAuthenticatedUser(t *testing.T) {
	handlers := map[string]http.HandlerFunc{
		"createLinkToken":  createLinkTokenHandler,
		"exchangeToken":    exchangeTokenHandler,
		"syncTransactions": syncTransactionsHandler,
		"insights":         getInsightsHandler,
		"transactions":     getTransactionsHandler,
		"items":            getItemsHandler,
		"accounts":         getAccountsHandler,
	}
	for name, handler := range handlers {
		t.Run(name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			handler(recorder, httptest.NewRequest(http.MethodGet, "/", nil))
			if recorder.Code != http.StatusUnauthorized || errorMessage(t, recorder) != "unauthenticated" {
				t.Fatalf("expected 401 unauthenticated, got %d %s", recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestSyncHandlerHonoursCooldown(t *testing.T) {
	transactionSyncGate.Mark("sync:987654")
	t.Cleanup(func() { transactionSyncGate.Clear("sync:987654") })

	request := httptest.NewRequest(http.MethodPost, "/", nil)
	request = request.WithContext(finsightAuth.WithAuthenticatedUser(request.Context(), 987654))
	recorder := httptest.NewRecorder()
	syncTransactionsHandler(recorder, request)

	if recorder.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429, got %d", recorder.Code)
	}
	if recorder.Header().Get("Retry-After") == "" {
		t.Fatal("expected Retry-After header")
	}
}

func TestWriteTooManyRequestsClampsRetryAfter(t *testing.T) {
	recorder := httptest.NewRecorder()
	writeTooManyRequests(recorder, "slow down", 200*time.Millisecond)
	if recorder.Header().Get("Retry-After") != "1" {
		t.Fatalf("expected Retry-After of 1, got %q", recorder.Header().Get("Retry-After"))
	}

	recorder = httptest.NewRecorder()
	writeTooManyRequests(recorder, "slow down", 90*time.Second)
	if recorder.Header().Get("Retry-After") != "90" {
		t.Fatalf("expected Retry-After of 90, got %q", recorder.Header().Get("Retry-After"))
	}
}

func TestWriteSyncFailure(t *testing.T) {
	reconnectBody := `{"error_type":"ITEM_ERROR","error_code":"ITEM_LOGIN_REQUIRED","error_message":"changed","request_id":"req-1"}`
	reconnectErr := plaidsdk.MakeGenericOpenAPIError([]byte(reconnectBody), "400 Bad Request", nil)
	transientBody := `{"error_type":"API_ERROR","error_code":"INTERNAL_SERVER_ERROR","error_message":"boom","request_id":"req-2"}`
	transientErr := plaidsdk.MakeGenericOpenAPIError([]byte(transientBody), "500", nil)

	recorder := httptest.NewRecorder()
	writeSyncFailure(recorder, "sync", reconnectErr, "generic")
	if recorder.Code != http.StatusConflict || !strings.Contains(recorder.Body.String(), reconnectRequiredCode) {
		t.Fatalf("expected 409 reconnect_required, got %d %s", recorder.Code, recorder.Body.String())
	}

	for name, err := range map[string]error{"transient plaid": transientErr, "non plaid": errors.New("db down")} {
		recorder = httptest.NewRecorder()
		writeSyncFailure(recorder, "sync", err, "generic message")
		if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "generic message" {
			t.Fatalf("%s: expected generic 500, got %d %s", name, recorder.Code, recorder.Body.String())
		}
	}
}

func TestRateLimitKeys(t *testing.T) {
	request := httptest.NewRequest(http.MethodGet, "/", nil)
	request.Header.Set("X-Real-IP", "4.4.4.4")
	if got := ipRateLimitKey(request); got != "ip:4.4.4.4" {
		t.Fatalf("unexpected ip key %q", got)
	}
	if got := authenticatedUserRateLimitKey(request); got != "user:anonymous" {
		t.Fatalf("unexpected anonymous key %q", got)
	}
	authed := request.WithContext(finsightAuth.WithAuthenticatedUser(request.Context(), 9))
	if got := authenticatedUserRateLimitKey(authed); got != "user:9" {
		t.Fatalf("unexpected user key %q", got)
	}
}

func TestIsConfiguredDemoUserWithoutMailbox(t *testing.T) {
	original := configuredDemoMailbox
	configuredDemoMailbox = ""
	t.Cleanup(func() { configuredDemoMailbox = original })

	isDemo, err := isConfiguredDemoUser(context.Background(), 1)
	if err != nil || isDemo {
		t.Fatalf("expected false, nil; got %v, %v", isDemo, err)
	}
}
