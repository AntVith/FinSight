package auth

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"golang.org/x/crypto/bcrypt"
)

func newTestService(t *testing.T) *Service {
	t.Helper()
	return &Service{
		jwtSecret:  testSecret(t),
		accessTTL:  time.Minute,
		refreshTTL: time.Hour,
		bcryptCost: bcrypt.MinCost,
	}
}

func setValidAuthEnv(t *testing.T) {
	t.Helper()
	t.Setenv("JWT_SECRET", string(testSecret(t)))
	t.Setenv("ACCESS_TOKEN_TTL_SECONDS", "")
	t.Setenv("REFRESH_TOKEN_TTL_SECONDS", "")
	t.Setenv("AUTH_BCRYPT_COST", "")
}

func TestNewFromEnvDefaults(t *testing.T) {
	setValidAuthEnv(t)
	service, err := NewFromEnv()
	if err != nil {
		t.Fatalf("NewFromEnv: %v", err)
	}
	if service.accessTTL != 900*time.Second || service.refreshTTL != 604800*time.Second || service.bcryptCost != 10 {
		t.Fatalf("unexpected defaults: %+v", service)
	}
	if service.AccessTTLSeconds() != 900 {
		t.Fatalf("expected 900 access seconds, got %d", service.AccessTTLSeconds())
	}
}

func TestNewFromEnvOverrides(t *testing.T) {
	setValidAuthEnv(t)
	t.Setenv("ACCESS_TOKEN_TTL_SECONDS", "60")
	t.Setenv("REFRESH_TOKEN_TTL_SECONDS", "120")
	t.Setenv("AUTH_BCRYPT_COST", "5")
	service, err := NewFromEnv()
	if err != nil {
		t.Fatalf("NewFromEnv: %v", err)
	}
	if service.AccessTTLSeconds() != 60 || service.refreshTTL != 120*time.Second || service.bcryptCost != 5 {
		t.Fatalf("unexpected overrides: %+v", service)
	}
}

func TestNewFromEnvRejectsBadConfig(t *testing.T) {
	cases := map[string]map[string]string{
		"short secret":   {"JWT_SECRET": "too-short"},
		"bad access":     {"ACCESS_TOKEN_TTL_SECONDS": "abc"},
		"zero refresh":   {"REFRESH_TOKEN_TTL_SECONDS": "0"},
		"bad cost":       {"AUTH_BCRYPT_COST": "x"},
		"cost too low":   {"AUTH_BCRYPT_COST": "1"},
		"cost too large": {"AUTH_BCRYPT_COST": "99"},
	}
	for name, overrides := range cases {
		t.Run(name, func(t *testing.T) {
			setValidAuthEnv(t)
			for key, value := range overrides {
				t.Setenv(key, value)
			}
			if _, err := NewFromEnv(); err == nil {
				t.Fatal("expected configuration error")
			}
		})
	}
}

func TestRegisterRejectsShortPasswordBeforeStorage(t *testing.T) {
	service := newTestService(t)
	_, _, _, _, err := service.Register(context.Background(), "user@example.com", "short", "A", "B")
	if !errors.Is(err, ErrPasswordTooShort) {
		t.Fatalf("expected ErrPasswordTooShort, got %v", err)
	}
}

func TestRefreshAndLogoutRejectBlankTokens(t *testing.T) {
	service := newTestService(t)
	if _, _, _, err := service.Refresh(context.Background(), "   "); !errors.Is(err, ErrInvalidRefreshToken) {
		t.Fatalf("expected ErrInvalidRefreshToken from Refresh, got %v", err)
	}
	if err := service.LogoutRevoke(context.Background(), ""); !errors.Is(err, ErrInvalidRefreshToken) {
		t.Fatalf("expected ErrInvalidRefreshToken from LogoutRevoke, got %v", err)
	}
}

func TestBearerMiddleware(t *testing.T) {
	service := newTestService(t)
	validToken, err := mintAccessJWT(service.jwtSecret, 11, time.Minute)
	if err != nil {
		t.Fatalf("mint: %v", err)
	}
	expiredToken, err := mintAccessJWT(service.jwtSecret, 11, -time.Minute)
	if err != nil {
		t.Fatalf("mint: %v", err)
	}

	var seenUser int
	protected := service.BearerMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seenUser, _ = AuthenticatedUserID(r.Context())
		w.WriteHeader(http.StatusNoContent)
	}))

	cases := []struct {
		name      string
		header    string
		wantCode  int
		wantError string
	}{
		{"no header", "", http.StatusUnauthorized, "missing or invalid authorization header"},
		{"wrong scheme", "Basic abc", http.StatusUnauthorized, "missing or invalid authorization header"},
		{"empty token", "Bearer  ", http.StatusUnauthorized, "missing or invalid authorization header"},
		{"bad token", "Bearer nope", http.StatusUnauthorized, "invalid or expired access token"},
		{"expired token", "Bearer " + expiredToken, http.StatusUnauthorized, "invalid or expired access token"},
		{"valid token", "Bearer " + validToken, http.StatusNoContent, ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			seenUser = 0
			request := httptest.NewRequest(http.MethodGet, "/", nil)
			if tc.header != "" {
				request.Header.Set("Authorization", tc.header)
			}
			recorder := httptest.NewRecorder()
			protected.ServeHTTP(recorder, request)
			if recorder.Code != tc.wantCode {
				t.Fatalf("expected %d, got %d", tc.wantCode, recorder.Code)
			}
			if tc.wantError != "" && !strings.Contains(recorder.Body.String(), tc.wantError) {
				t.Fatalf("expected body to contain %q, got %s", tc.wantError, recorder.Body.String())
			}
			if tc.wantCode == http.StatusNoContent && seenUser != 11 {
				t.Fatalf("expected handler to see user 11, got %d", seenUser)
			}
		})
	}
}

// failingResponseWriter simulates a client that hung up before the error body was written.
type failingResponseWriter struct {
	header http.Header
	status int
}

func (writer *failingResponseWriter) Header() http.Header { return writer.header }

func (writer *failingResponseWriter) WriteHeader(status int) { writer.status = status }

func (writer *failingResponseWriter) Write([]byte) (int, error) {
	return 0, errors.New("client disconnected")
}

func TestBearerMiddlewareToleratesWriteFailure(t *testing.T) {
	service := newTestService(t)
	called := false
	protected := service.BearerMiddleware(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		called = true
	}))
	writer := &failingResponseWriter{header: http.Header{}}
	protected.ServeHTTP(writer, httptest.NewRequest(http.MethodGet, "/", nil))
	if writer.status != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", writer.status)
	}
	if called {
		t.Fatal("next handler must not run for an unauthenticated request")
	}
}
