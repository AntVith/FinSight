# To do and known issues

Open findings from the test coverage review (PR #19). Each item names where it lives and a suggested fix. Fix in a separate PR per concern.

## Rate limits can be bypassed with spoofed client IP headers

- Severity: high
- Where: `backend/internal/ratelimit/limiter.go` (`ClientIP`, `Allow`, `Remaining`) and `backend/api/http.go` (`middleware.RealIP`, `rateLimitKeyForRequest`)
- Problem: `ClientIP` prefers the client-supplied `X-Real-IP` and the left-most `X-Forwarded-For` hop, and `middleware.RealIP` rewrites `RemoteAddr` from the same headers. The login, register and refresh limits are keyed by IP, so a client can send a different `X-Forwarded-For` on each request and never hit a limit. That allows password guessing and unlimited registration.
- Related: the limiter's `events` and `lastPassAt` maps never evict keys, so each spoofed IP leaves an entry behind and memory grows without bound.
- Suggested fix:
  - Trust forwarding headers only from a configured number of trusted proxy hops (for example an env-driven count), and read the address from the right end of `X-Forwarded-For`.
  - Fall back to `RemoteAddr` when no trusted proxy is configured.
  - Add a periodic sweep that drops expired keys.
- Tests: add cases to `backend/internal/ratelimit` and `backend/api/http_test.go` that send spoofed headers and assert the limit still applies.
- Note: env vars are a human gate, so get approval before adding the trusted proxy setting.
