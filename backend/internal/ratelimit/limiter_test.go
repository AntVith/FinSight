package ratelimit

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestCooldownGateBlocksAfterMark(t *testing.T) {
	gate := NewCooldownGate(time.Hour)
	gate.Mark("sync:1")

	blocked, retryAfter := gate.Remaining("sync:1")
	if !blocked || retryAfter <= 0 {
		t.Fatalf("expected key to be in cooldown, got blocked=%v retryAfter=%v", blocked, retryAfter)
	}
}

func TestCooldownGateClearReleasesKey(t *testing.T) {
	gate := NewCooldownGate(time.Hour)
	gate.Mark("sync:1")
	gate.Mark("sync:2")

	gate.Clear("sync:1")

	if blocked, _ := gate.Remaining("sync:1"); blocked {
		t.Fatal("expected cleared key to be allowed again")
	}
	if blocked, _ := gate.Remaining("sync:2"); !blocked {
		t.Fatal("clearing one key must not release other keys")
	}
}

func TestCooldownGateExpiresAfterCooldown(t *testing.T) {
	now := time.Date(2025, 1, 1, 0, 0, 0, 0, time.UTC)
	gate := NewCooldownGate(time.Minute)
	gate.clockNow = func() time.Time { return now }
	gate.Mark("k")

	now = now.Add(30 * time.Second)
	blocked, retryAfter := gate.Remaining("k")
	if !blocked || retryAfter != 30*time.Second {
		t.Fatalf("expected 30s remaining, got blocked=%v retryAfter=%v", blocked, retryAfter)
	}

	now = now.Add(31 * time.Second)
	if blocked, _ := gate.Remaining("k"); blocked {
		t.Fatal("expected cooldown to have elapsed")
	}
	if blocked, _ := gate.Remaining("never-marked"); blocked {
		t.Fatal("unknown key must not be blocked")
	}
}

func TestLimiterAllowsUpToLimitThenBlocksPerKey(t *testing.T) {
	now := time.Date(2025, 1, 1, 0, 0, 0, 0, time.UTC)
	limiter := NewLimiter(2, time.Minute)
	limiter.clockNow = func() time.Time { return now }

	if !limiter.Allow("a") || !limiter.Allow("a") {
		t.Fatal("expected first two events to pass")
	}
	if limiter.Allow("a") {
		t.Fatal("expected third event to be blocked")
	}
	if !limiter.Allow("b") {
		t.Fatal("limits must be tracked per key")
	}

	now = now.Add(time.Minute + time.Second)
	if !limiter.Allow("a") {
		t.Fatal("expected old events to fall out of the window")
	}
}

func TestMiddlewareReturns429WhenBlocked(t *testing.T) {
	limiter := NewLimiter(1, time.Minute)
	reached := 0
	handler := Middleware(limiter, func(*http.Request) string { return "" })(
		http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			reached++
			w.WriteHeader(http.StatusOK)
		}),
	)

	first := httptest.NewRecorder()
	handler.ServeHTTP(first, httptest.NewRequest(http.MethodGet, "/", nil))
	if first.Code != http.StatusOK {
		t.Fatalf("expected first request to pass, got %d", first.Code)
	}

	second := httptest.NewRecorder()
	handler.ServeHTTP(second, httptest.NewRequest(http.MethodGet, "/", nil))
	if second.Code != http.StatusTooManyRequests || second.Header().Get("Retry-After") != "60" {
		t.Fatalf("expected 429 with Retry-After, got %d %q", second.Code, second.Header().Get("Retry-After"))
	}
	if reached != 1 {
		t.Fatalf("expected handler to run once, ran %d", reached)
	}
}

func TestClientIPPrecedence(t *testing.T) {
	cases := []struct {
		name       string
		realIP     string
		forwarded  string
		remoteAddr string
		want       string
	}{
		{"x-real-ip wins", "1.1.1.1", "2.2.2.2", "3.3.3.3:80", "1.1.1.1"},
		{"leftmost forwarded hop", "", " 2.2.2.2 , 9.9.9.9", "3.3.3.3:80", "2.2.2.2"},
		{"remote addr strips port", "", "", "3.3.3.3:80", "3.3.3.3"},
		{"remote addr without port", "", "", "3.3.3.3", "3.3.3.3"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodGet, "/", nil)
			request.RemoteAddr = tc.remoteAddr
			if tc.realIP != "" {
				request.Header.Set("X-Real-IP", tc.realIP)
			}
			if tc.forwarded != "" {
				request.Header.Set("X-Forwarded-For", tc.forwarded)
			}
			if got := ClientIP(request); got != tc.want {
				t.Fatalf("expected %q, got %q", tc.want, got)
			}
		})
	}
}
