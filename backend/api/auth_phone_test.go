package api

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
	"github.com/AntVith/FinSight/backend/internal/phone"
	"github.com/AntVith/FinSight/backend/internal/ratelimit"
	"github.com/AntVith/FinSight/backend/internal/sms"
	"github.com/AntVith/FinSight/backend/internal/testdb"
)

const (
	flowPassword = "fake-password-123"
	flowDOB      = "1990-04-12"
)

var (
	flowCounter = atomic.Uint32{}
	codePattern = regexp.MustCompile(`\b(\d{6})\b`)
)

// flowHarness drives the real router against the test database with the fake SMS sender.
type flowHarness struct {
	t       *testing.T
	router  http.Handler
	service *finsightAuth.Service
	sender  *sms.Fake
}

func newFlowHarness(t *testing.T) *flowHarness {
	t.Helper()
	testdb.Open(t)
	t.Setenv("REGISTRATION_ENABLED", "true")
	service := newTestService(t)
	sender := sms.NewFake()
	service.SetSMSSender(sender)
	return &flowHarness{t: t, router: NewRouter(service), service: service, sender: sender}
}

// flowPhoneBase randomizes where each process starts in the reserved fictional 212-555-01xx
// range; consecutive calls then never repeat within a process, so the process-local
// per-phone limiter cannot carry over between tests.
var (
	flowPhoneBase    = uint32(time.Now().UnixNano() / 1000)
	flowPhoneCounter atomic.Uint32
)

func uniqueFlowPhone() (national, e164 string) {
	suffix := int((flowPhoneBase+flowPhoneCounter.Add(1))%100) + 100
	return fmt.Sprintf("(212) 555-0%d", suffix), fmt.Sprintf("+12125550%d", suffix)
}

func (h *flowHarness) email() string {
	email := fmt.Sprintf("flow-%d-%d@example.test", time.Now().UnixNano(), flowCounter.Add(1))
	h.t.Cleanup(func() { _, _ = db.DB.Exec(`DELETE FROM finsight.users WHERE email = $1`, email) })
	return email
}

func registerBody(email, phoneNumber string, overrides map[string]any) string {
	body := map[string]any{
		"first_name": "Fake", "last_name": "Person", "email": email, "password": flowPassword,
		"phone": phoneNumber, "date_of_birth": flowDOB, "terms_accepted": true,
	}
	for key, value := range overrides {
		if value == nil {
			delete(body, key)
		} else {
			body[key] = value
		}
	}
	encoded, _ := json.Marshal(body)
	return string(encoded)
}

func (h *flowHarness) post(path, body string) *httptest.ResponseRecorder {
	return send(h.router, http.MethodPost, path, body, uniqueTestIP(), nil)
}

func decodeMap(t *testing.T, recorder *httptest.ResponseRecorder) map[string]any {
	t.Helper()
	var decoded map[string]any
	decodeJSON(t, recorder, &decoded)
	return decoded
}

func (h *flowHarness) lastCode() string {
	message, ok := h.sender.Last()
	if !ok {
		h.t.Fatal("expected an SMS to have been sent")
	}
	match := codePattern.FindStringSubmatch(message.Body)
	if match == nil {
		h.t.Fatalf("no code in message %q", message.Body)
	}
	return match[1]
}

// signUp registers and verifies an account, returning its email and phone.
func (h *flowHarness) signUp() (email, e164 string) {
	h.t.Helper()
	national, e164 := uniqueFlowPhone()
	email = h.email()
	registered := h.post("/api/auth/register", registerBody(email, national, nil))
	if registered.Code != http.StatusCreated {
		h.t.Fatalf("register: %d %s", registered.Code, registered.Body.String())
	}
	challenge := decodeMap(h.t, registered)["challenge_token"].(string)
	verified := h.post("/api/auth/verify-phone", fmt.Sprintf(`{"challenge_token":%q,"code":%q}`, challenge, h.lastCode()))
	if verified.Code != http.StatusOK {
		h.t.Fatalf("verify: %d %s", verified.Code, verified.Body.String())
	}
	return email, e164
}

func TestRegisterReturnsPendingChallengeAndNeverLeaksPII(t *testing.T) {
	h := newFlowHarness(t)
	national, e164 := uniqueFlowPhone()
	recorder := h.post("/api/auth/register", registerBody(h.email(), national, nil))
	if recorder.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d %s", recorder.Code, recorder.Body.String())
	}
	body := decodeMap(t, recorder)
	if body["status"] != "challenge_required" || body["purpose"] != "signup" || body["factor_type"] != "sms" {
		t.Fatalf("unexpected challenge: %v", body)
	}
	for _, forbidden := range []string{"access_token", "refresh_token", "date_of_birth", "phone", "user"} {
		if _, present := body[forbidden]; present {
			t.Fatalf("response must not contain %q: %v", forbidden, body)
		}
	}
	if masked, _ := body["masked_phone"].(string); masked != phone.Mask(e164) || strings.Contains(recorder.Body.String(), e164) {
		t.Fatalf("expected only the masked phone, got %v", body)
	}
	if strings.Contains(recorder.Body.String(), "1990") {
		t.Fatalf("response contains the date of birth: %s", recorder.Body.String())
	}
	if sent := h.sender.Sent(); len(sent) != 1 || sent[0].To != e164 {
		t.Fatalf("expected exactly one send to the normalized number, got %v", sent)
	}
}

func TestRegisterValidationCreatesNothingAndSendsNothing(t *testing.T) {
	h := newFlowHarness(t)
	underage := time.Now().AddDate(-17, 0, 0).Format("2006-01-02")
	cases := []struct {
		name      string
		overrides map[string]any
		wantMsg   string
	}{
		{"terms missing", map[string]any{"terms_accepted": nil}, "terms must be accepted"},
		{"terms false", map[string]any{"terms_accepted": false}, "terms must be accepted"},
		{"blank first name", map[string]any{"first_name": "  "}, "first and last name are required"},
		{"blank last name", map[string]any{"last_name": ""}, "first and last name are required"},
		{"bad email", map[string]any{"email": "not-an-email"}, "invalid email address"},
		{"short password", map[string]any{"password": "short"}, "password must be at least"},
		{"underage", map[string]any{"date_of_birth": underage}, "You must be 18 or older to create an account"},
		{"future dob", map[string]any{"date_of_birth": "2999-01-01"}, "enter a valid date of birth"},
		{"garbage dob", map[string]any{"date_of_birth": "yesterday"}, "enter a valid date of birth"},
		{"seven digit phone", map[string]any{"phone": "5550100"}, "enter a valid US or Canadian phone number"},
		{"letters phone", map[string]any{"phone": "abc"}, "enter a valid US or Canadian phone number"},
		{"empty phone", map[string]any{"phone": ""}, "enter a valid US or Canadian phone number"},
		{"sixteen digit phone", map[string]any{"phone": "1234567890123456"}, "enter a valid US or Canadian phone number"},
		{"unsupported region", map[string]any{"phone": "+442071838750"}, "only US and Canadian phone numbers are supported"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			email := h.email()
			national, _ := uniqueFlowPhone()
			overrides := map[string]any{"email": email, "phone": national}
			for key, value := range tc.overrides {
				overrides[key] = value
			}
			recorder := h.post("/api/auth/register", registerBody(email, national, overrides))
			if recorder.Code != http.StatusBadRequest || !strings.Contains(errorMessage(t, recorder), tc.wantMsg) {
				t.Fatalf("expected 400 containing %q, got %d %s", tc.wantMsg, recorder.Code, recorder.Body.String())
			}
			if user, err := repository.GetUserByEmail(context.Background(), email); err != nil || user != nil {
				t.Fatalf("no user may be created (user=%v err=%v)", user, err)
			}
		})
	}
	if sent := h.sender.Sent(); len(sent) != 0 {
		t.Fatalf("validation failures must not send SMS, got %d", len(sent))
	}
}

func TestRegisterNormalizesPhoneFormatsToOneNumber(t *testing.T) {
	h := newFlowHarness(t)
	_, e164 := uniqueFlowPhone()
	local := strings.TrimPrefix(e164, "+1")
	formats := []string{e164, "+1 " + local[:3] + " " + local[3:6] + " " + local[6:], local[:3] + "-" + local[3:6] + "-" + local[6:]}
	for _, format := range formats {
		recorder := h.post("/api/auth/register", registerBody(h.email(), format, nil))
		if recorder.Code != http.StatusCreated {
			t.Fatalf("format %q: %d %s", format, recorder.Code, recorder.Body.String())
		}
	}
	for _, message := range h.sender.Sent() {
		if message.To != e164 {
			t.Fatalf("expected every send to %s, got %s", e164, message.To)
		}
	}
	if len(h.sender.Sent()) != len(formats) {
		t.Fatalf("expected %d sends", len(formats))
	}
}

func TestRegisterDuplicateEmailConflictsAndSharedPhoneIsAllowed(t *testing.T) {
	h := newFlowHarness(t)
	national, _ := uniqueFlowPhone()
	email := h.email()
	if recorder := h.post("/api/auth/register", registerBody(email, national, nil)); recorder.Code != http.StatusCreated {
		t.Fatalf("first register: %d", recorder.Code)
	}
	if recorder := h.post("/api/auth/register", registerBody(email, national, nil)); recorder.Code != http.StatusConflict {
		t.Fatalf("same email must conflict, got %d %s", recorder.Code, recorder.Body.String())
	}
	if recorder := h.post("/api/auth/register", registerBody(h.email(), national, nil)); recorder.Code != http.StatusCreated {
		t.Fatalf("a different email may share the phone, got %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestVerifyPhoneIssuesTokensOnceWithGenericFailures(t *testing.T) {
	h := newFlowHarness(t)
	national, _ := uniqueFlowPhone()
	email := h.email()
	challenge := decodeMap(t, h.post("/api/auth/register", registerBody(email, national, nil)))["challenge_token"].(string)
	code := h.lastCode()
	wrongCode := "000000"
	if code == wrongCode {
		wrongCode = "111111"
	}

	wrong := h.post("/api/auth/verify-phone", fmt.Sprintf(`{"challenge_token":%q,"code":%q}`, challenge, wrongCode))
	forged := h.post("/api/auth/verify-phone", fmt.Sprintf(`{"challenge_token":"forged.token","code":%q}`, code))
	for _, rejected := range []*httptest.ResponseRecorder{wrong, forged} {
		if rejected.Code != http.StatusBadRequest || errorMessage(t, rejected) != "That code is not correct or has expired." {
			t.Fatalf("expected the generic 400, got %d %s", rejected.Code, rejected.Body.String())
		}
	}
	if wrong.Body.String() != forged.Body.String() {
		t.Fatal("wrong code and forged challenge must be indistinguishable")
	}

	ok := h.post("/api/auth/verify-phone", fmt.Sprintf(`{"challenge_token":%q,"code":%q}`, challenge, code))
	if ok.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d %s", ok.Code, ok.Body.String())
	}
	var envelope tokenResponseEnvelope
	decodeJSON(t, ok, &envelope)
	if envelope.Status != "authenticated" || envelope.AccessToken == "" || envelope.RefreshToken == "" || envelope.User.Email != email {
		t.Fatalf("unexpected envelope: %+v", envelope)
	}
	reused := h.post("/api/auth/verify-phone", fmt.Sprintf(`{"challenge_token":%q,"code":%q}`, challenge, code))
	if reused.Code != http.StatusBadRequest {
		t.Fatalf("a code must work once, got %d", reused.Code)
	}
	if blank := h.post("/api/auth/verify-phone", `{"challenge_token":"x"}`); blank.Code != http.StatusBadRequest {
		t.Fatalf("missing code should be 400, got %d", blank.Code)
	}
}

func TestLoginChallengeFlow(t *testing.T) {
	h := newFlowHarness(t)
	email, e164 := h.signUp()
	h.sender.Reset()

	logged := h.post("/api/auth/login", `{"email":"`+email+`","password":"`+flowPassword+`"}`)
	if logged.Code != http.StatusOK {
		t.Fatalf("login: %d %s", logged.Code, logged.Body.String())
	}
	body := decodeMap(t, logged)
	if body["status"] != "challenge_required" || body["purpose"] != "login" || body["masked_phone"] != phone.Mask(e164) {
		t.Fatalf("unexpected login challenge: %v", body)
	}
	if _, hasTokens := body["access_token"]; hasTokens || strings.Contains(logged.Body.String(), e164) {
		t.Fatalf("challenge must not carry tokens or the full phone: %s", logged.Body.String())
	}
	if len(h.sender.Sent()) != 1 {
		t.Fatalf("expected one code sent, got %d", len(h.sender.Sent()))
	}

	challenge := body["challenge_token"].(string)
	wrong := h.post("/api/auth/login/verify", fmt.Sprintf(`{"challenge_token":%q,"code":"abcdef"}`, challenge))
	if wrong.Code != http.StatusUnauthorized {
		t.Fatalf("wrong code: %d", wrong.Code)
	}
	verified := h.post("/api/auth/login/verify", fmt.Sprintf(`{"challenge_token":%q,"code":%q}`, challenge, h.lastCode()))
	if verified.Code != http.StatusOK {
		t.Fatalf("login verify: %d %s", verified.Code, verified.Body.String())
	}
	var envelope tokenResponseEnvelope
	decodeJSON(t, verified, &envelope)
	if envelope.Status != "authenticated" || envelope.AccessToken == "" || envelope.User.Email != email {
		t.Fatalf("unexpected envelope: %+v", envelope)
	}
	if signupVerify := h.post("/api/auth/verify-phone", fmt.Sprintf(`{"challenge_token":%q,"code":"123456"}`, challenge)); signupVerify.Code != http.StatusBadRequest {
		t.Fatalf("a login challenge must not complete signup, got %d", signupVerify.Code)
	}
}

func TestLoginWithoutVerifiedPhoneVariants(t *testing.T) {
	h := newFlowHarness(t)

	t.Run("legacy user without a phone gets tokens directly", func(t *testing.T) {
		email := h.email()
		if _, _, _, _, err := h.service.Register(context.Background(), email, flowPassword, "Legacy", "User"); err != nil {
			t.Fatalf("seed legacy user: %v", err)
		}
		recorder := h.post("/api/auth/login", `{"email":"`+email+`","password":"`+flowPassword+`"}`)
		body := decodeMap(t, recorder)
		if recorder.Code != http.StatusOK || body["status"] != "authenticated" || body["access_token"] == "" {
			t.Fatalf("expected direct tokens, got %d %v", recorder.Code, body)
		}
	})

	t.Run("unverified signup resumes the signup challenge", func(t *testing.T) {
		national, _ := uniqueFlowPhone()
		email := h.email()
		if recorder := h.post("/api/auth/register", registerBody(email, national, nil)); recorder.Code != http.StatusCreated {
			t.Fatalf("register: %d", recorder.Code)
		}
		recorder := h.post("/api/auth/login", `{"email":"`+email+`","password":"`+flowPassword+`"}`)
		body := decodeMap(t, recorder)
		if recorder.Code != http.StatusOK || body["purpose"] != "signup" || body["access_token"] != nil {
			t.Fatalf("expected a signup challenge, got %d %v", recorder.Code, body)
		}
	})

	t.Run("demo account gets tokens directly even with a verified phone", func(t *testing.T) {
		demoHarness := &flowHarness{t: t}
		email := h.email()
		t.Setenv("DEMO_USER_EMAIL", email)
		demoService := newTestService(t)
		demoService.SetSMSSender(h.sender)
		demoHarness.router = NewRouter(demoService)
		demoHarness.sender = h.sender
		national, _ := uniqueFlowPhone()
		challenge := decodeMap(t, send(demoHarness.router, http.MethodPost, "/api/auth/register", registerBody(email, national, nil), uniqueTestIP(), nil))["challenge_token"].(string)
		verified := send(demoHarness.router, http.MethodPost, "/api/auth/verify-phone", fmt.Sprintf(`{"challenge_token":%q,"code":%q}`, challenge, h.lastCode()), uniqueTestIP(), nil)
		if verified.Code != http.StatusOK {
			t.Fatalf("verify: %d", verified.Code)
		}
		recorder := send(demoHarness.router, http.MethodPost, "/api/auth/login", `{"email":"`+email+`","password":"`+flowPassword+`"}`, uniqueTestIP(), nil)
		if body := decodeMap(t, recorder); body["status"] != "authenticated" {
			t.Fatalf("demo login must return tokens, got %v", body)
		}
	})
}

func TestLoginFailuresAreIndistinguishable(t *testing.T) {
	h := newFlowHarness(t)
	email, _ := h.signUp()
	wrongPassword := h.post("/api/auth/login", `{"email":"`+email+`","password":"wrong-password-123"}`)
	unknownEmail := h.post("/api/auth/login", `{"email":"nobody-`+email+`","password":"`+flowPassword+`"}`)
	if wrongPassword.Code != http.StatusUnauthorized || unknownEmail.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401s, got %d and %d", wrongPassword.Code, unknownEmail.Code)
	}
	if wrongPassword.Body.String() != unknownEmail.Body.String() || errorMessage(t, wrongPassword) != "Invalid email or password" {
		t.Fatalf("bodies differ: %q vs %q", wrongPassword.Body.String(), unknownEmail.Body.String())
	}
}

func TestResendCooldownAndPerChallengeLimit(t *testing.T) {
	h := newFlowHarness(t)
	national, _ := uniqueFlowPhone()
	challenge := decodeMap(t, h.post("/api/auth/register", registerBody(h.email(), national, nil)))["challenge_token"].(string)
	body := fmt.Sprintf(`{"challenge_token":%q}`, challenge)

	tooSoon := h.post("/api/auth/resend-code", body)
	if tooSoon.Code != http.StatusTooManyRequests || tooSoon.Header().Get("Retry-After") != "30" {
		t.Fatalf("expected 429 with Retry-After 30, got %d %q", tooSoon.Code, tooSoon.Header().Get("Retry-After"))
	}
	if len(h.sender.Sent()) != 1 {
		t.Fatalf("a rejected resend must not send, got %d sends", len(h.sender.Sent()))
	}
	for attempt := 0; attempt < 5; attempt++ {
		h.post("/api/auth/resend-code", body)
	}
	limited := h.post("/api/auth/resend-code", body)
	if limited.Code != http.StatusTooManyRequests || limited.Header().Get("Retry-After") != "3600" {
		t.Fatalf("expected the per-challenge hourly limit, got %d %q", limited.Code, limited.Header().Get("Retry-After"))
	}
	if forged := h.post("/api/auth/resend-code", `{"challenge_token":"forged.token"}`); forged.Code != http.StatusBadRequest || errorMessage(t, forged) != "That code is not correct or has expired." {
		t.Fatalf("forged challenge should be the generic 400, got %d %s", forged.Code, forged.Body.String())
	}
}

func TestSixthSendToOnePhoneIsRejectedAcrossAccounts(t *testing.T) {
	h := newFlowHarness(t)
	national, _ := uniqueFlowPhone()
	for attempt := 1; attempt <= 5; attempt++ {
		if recorder := h.post("/api/auth/register", registerBody(h.email(), national, nil)); recorder.Code != http.StatusCreated {
			t.Fatalf("send %d: %d %s", attempt, recorder.Code, recorder.Body.String())
		}
	}
	blocked := h.post("/api/auth/register", registerBody(h.email(), national, nil))
	if blocked.Code != http.StatusTooManyRequests || blocked.Header().Get("Retry-After") == "" {
		t.Fatalf("expected 429 with Retry-After on the sixth send, got %d", blocked.Code)
	}
	if len(h.sender.Sent()) != 5 {
		t.Fatalf("expected 5 sends, got %d", len(h.sender.Sent()))
	}
}

func TestPurgeRemovesStaleUnverifiedSignups(t *testing.T) {
	h := newFlowHarness(t)
	national, _ := uniqueFlowPhone()
	email := h.email()
	if recorder := h.post("/api/auth/register", registerBody(email, national, nil)); recorder.Code != http.StatusCreated {
		t.Fatalf("register: %d", recorder.Code)
	}
	if _, err := db.DB.Exec(`UPDATE finsight.users SET created_at = NOW() - INTERVAL '25 hours' WHERE email = $1`, email); err != nil {
		t.Fatalf("backdate: %v", err)
	}
	if _, err := h.service.PurgeUnverifiedSignups(context.Background()); err != nil {
		t.Fatalf("purge: %v", err)
	}
	if user, err := repository.GetUserByEmail(context.Background(), email); err != nil || user != nil {
		t.Fatalf("stale signup should be purged (user=%v err=%v)", user, err)
	}
}

func TestAuthFlowLogsContainNoCodesDOBOrFullPhone(t *testing.T) {
	h := newFlowHarness(t)
	var captured bytes.Buffer
	log.SetOutput(&captured)
	t.Cleanup(func() { log.SetOutput(log.Default().Writer()) })

	national, e164 := uniqueFlowPhone()
	email := h.email()
	var transcript strings.Builder
	record := func(recorder *httptest.ResponseRecorder) *httptest.ResponseRecorder {
		transcript.WriteString(recorder.Body.String())
		return recorder
	}
	challenge := decodeMap(t, record(h.post("/api/auth/register", registerBody(email, national, nil))))["challenge_token"].(string)
	codes := []string{h.lastCode()}
	record(h.post("/api/auth/verify-phone", fmt.Sprintf(`{"challenge_token":%q,"code":"000000"}`, challenge)))
	record(h.post("/api/auth/verify-phone", fmt.Sprintf(`{"challenge_token":%q,"code":%q}`, challenge, codes[0])))
	h.sender.Reset()
	loginChallenge := decodeMap(t, record(h.post("/api/auth/login", `{"email":"`+email+`","password":"`+flowPassword+`"}`)))["challenge_token"].(string)
	codes = append(codes, h.lastCode())
	record(h.post("/api/auth/login/verify", fmt.Sprintf(`{"challenge_token":%q,"code":%q}`, loginChallenge, codes[1])))

	logs := captured.String()
	for _, secret := range append(codes, e164, strings.TrimPrefix(e164, "+1"), flowDOB, flowPassword) {
		if strings.Contains(logs, secret) {
			t.Fatalf("logs leaked %q: %s", secret, logs)
		}
	}
	for _, rawCode := range codes {
		if strings.Contains(transcript.String(), rawCode) {
			t.Fatalf("a response body echoed a code")
		}
	}
}

func TestEveryAuthRouteIsBehindAPerIPLimiter(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "true")
	router := newTestRouter(t)
	routes := []struct {
		path  string
		limit int
	}{
		{"/api/auth/register", 5},
		{"/api/auth/login", 10},
		{"/api/auth/verify-phone", 10},
		{"/api/auth/resend-code", 10},
		{"/api/auth/login/verify", 10},
	}
	for _, route := range routes {
		t.Run(route.path, func(t *testing.T) {
			ip := uniqueTestIP()
			for attempt := 1; attempt <= route.limit; attempt++ {
				if recorder := send(router, http.MethodPost, route.path, `{}`, ip, nil); recorder.Code != http.StatusBadRequest {
					t.Fatalf("attempt %d: expected 400, got %d", attempt, recorder.Code)
				}
			}
			if blocked := send(router, http.MethodPost, route.path, `{}`, ip, nil); blocked.Code != http.StatusTooManyRequests {
				t.Fatalf("expected 429 after %d requests, got %d", route.limit, blocked.Code)
			}
			if other := send(router, http.MethodPost, route.path, `{}`, uniqueTestIP(), nil); other.Code != http.StatusBadRequest {
				t.Fatalf("another IP must not be limited, got %d", other.Code)
			}
		})
	}
}

func TestSMSSendRoutesShareAnHourlyIPBudget(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "false")
	previous := authSMSSendIPLimiter
	authSMSSendIPLimiter = ratelimit.NewLimiter(2, time.Hour)
	t.Cleanup(func() { authSMSSendIPLimiter = previous })
	router := newTestRouter(t)

	ip := uniqueTestIP()
	for attempt := 1; attempt <= 2; attempt++ {
		if recorder := send(router, http.MethodPost, "/api/auth/register", `{}`, ip, nil); recorder.Code != http.StatusForbidden {
			t.Fatalf("attempt %d: expected 403, got %d", attempt, recorder.Code)
		}
	}
	for _, path := range []string{"/api/auth/register", "/api/auth/resend-code"} {
		if blocked := send(router, http.MethodPost, path, `{}`, ip, nil); blocked.Code != http.StatusTooManyRequests {
			t.Fatalf("%s: the hourly send budget should be spent, got %d", path, blocked.Code)
		}
	}
}

func TestWriteChallengeFlowErrorMapping(t *testing.T) {
	cases := []struct {
		name       string
		err        error
		wantStatus int
		wantMsg    string
		retryAfter string
	}{
		{"email taken", repository.ErrEmailTaken, http.StatusConflict, "email already registered", ""},
		{"underage", finsightAuth.ErrUnderage, http.StatusBadRequest, "You must be 18 or older to create an account", ""},
		{"wrapped landline", fmt.Errorf("auth: phone: %w", phone.ErrLandline), http.StatusBadRequest, "landline numbers cannot receive text messages", ""},
		{"invalid credentials", finsightAuth.ErrInvalidCredentials, http.StatusUnauthorized, "Invalid email or password", ""},
		{"invalid code", finsightAuth.ErrInvalidCode, http.StatusUnauthorized, "That code is not correct or has expired.", ""},
		{"invalid challenge", finsightAuth.ErrInvalidChallenge, http.StatusUnauthorized, "That code is not correct or has expired.", ""},
		{"resend too soon", finsightAuth.ErrResendTooSoon, http.StatusTooManyRequests, "Please wait before requesting another code.", "30"},
		{"too many codes", finsightAuth.ErrTooManyCodes, http.StatusTooManyRequests, "Too many codes requested for this phone, try again later.", "3600"},
		{"sms not configured stays generic", finsightAuth.ErrSMSNotConfigured, http.StatusInternalServerError, "registration failed", ""},
		{"unexpected", errors.New("db down"), http.StatusInternalServerError, "registration failed", ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			writeChallengeFlowError(recorder, "auth register", tc.err)
			if recorder.Code != tc.wantStatus || errorMessage(t, recorder) != tc.wantMsg || recorder.Header().Get("Retry-After") != tc.retryAfter {
				t.Fatalf("got %d %q retry-after %q", recorder.Code, recorder.Body.String(), recorder.Header().Get("Retry-After"))
			}
		})
	}
	for operation, want := range map[string]string{"auth login": "login failed", "auth verify phone": "verification failed"} {
		recorder := httptest.NewRecorder()
		writeChallengeFlowError(recorder, operation, errors.New("db down"))
		if errorMessage(t, recorder) != want {
			t.Fatalf("%s: expected %q, got %s", operation, want, recorder.Body.String())
		}
	}
}

func TestWriteSignupCodeErrorMapping(t *testing.T) {
	cases := []struct {
		name       string
		err        error
		wantStatus int
		wantMsg    string
	}{
		{"invalid code", finsightAuth.ErrInvalidCode, http.StatusBadRequest, "That code is not correct or has expired."},
		{"wrapped invalid challenge", fmt.Errorf("auth: %w", finsightAuth.ErrInvalidChallenge), http.StatusBadRequest, "That code is not correct or has expired."},
		{"invalid credentials stay 401", finsightAuth.ErrInvalidCredentials, http.StatusUnauthorized, "Invalid email or password"},
		{"unexpected stays 500", errors.New("db down"), http.StatusInternalServerError, "verification failed"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			writeSignupCodeError(recorder, "auth verify phone", tc.err)
			if recorder.Code != tc.wantStatus || errorMessage(t, recorder) != tc.wantMsg {
				t.Fatalf("got %d %s", recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestChallengeRoutesRejectMalformedBodies(t *testing.T) {
	router := newTestRouter(t)
	for _, path := range []string{"/api/auth/verify-phone", "/api/auth/login/verify", "/api/auth/resend-code"} {
		if recorder := send(router, http.MethodPost, path, `{`, uniqueTestIP(), nil); recorder.Code != http.StatusBadRequest || errorMessage(t, recorder) != "invalid request body" {
			t.Fatalf("%s malformed: %d %s", path, recorder.Code, recorder.Body.String())
		}
	}
	if recorder := send(router, http.MethodPost, "/api/auth/resend-code", `{"challenge_token":" "}`, uniqueTestIP(), nil); recorder.Code != http.StatusBadRequest {
		t.Fatalf("blank challenge: %d", recorder.Code)
	}
}

func TestVerifiedTokensNeedAnExistingUserRow(t *testing.T) {
	issue := func(context.Context, string, string) (*finsightAuth.TokenResult, error) {
		return &finsightAuth.TokenResult{AccessToken: "a", RefreshToken: "r", ExpiresIn: 60, UserID: 5}, nil
	}
	handler := authVerifyCodePOST("auth verify phone", issue)
	body := `{"challenge_token":"fake-challenge","code":"123456"}`
	for name, arrange := range map[string]func(){
		"lookup error": func() {
			useMockDB(t).ExpectQuery(`FROM finsight\.users\s+WHERE id`).WillReturnError(errors.New("db down"))
		},
		"missing row": func() {
			useMockDB(t).ExpectQuery(`FROM finsight\.users\s+WHERE id`).WillReturnError(sql.ErrNoRows)
		},
	} {
		t.Run(name, func(t *testing.T) {
			arrange()
			recorder := httptest.NewRecorder()
			handler.ServeHTTP(recorder, httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body)))
			if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "could not load user profile" {
				t.Fatalf("got %d %s", recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestInvalidRegisterRequestsDoNotSpendAPhonesSendBudget(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "true")
	router := newTestRouter(t)
	victimPhone := "(212) 555-0177"
	underage := time.Now().AddDate(-17, 0, 0).Format("2006-01-02")
	invalidBodies := []string{
		registerBody("not-an-email", victimPhone, nil),
		registerBody("fake-terms@example.test", victimPhone, map[string]any{"terms_accepted": nil}),
		registerBody("fake-minor@example.test", victimPhone, map[string]any{"date_of_birth": underage}),
	}
	// More attempts than the old 5 per hour budget; none may be throttled because none can send.
	for attempt := 0; attempt < 12; attempt++ {
		recorder := send(router, http.MethodPost, "/api/auth/register", invalidBodies[attempt%len(invalidBodies)], uniqueTestIP(), nil)
		if recorder.Code != http.StatusBadRequest {
			t.Fatalf("attempt %d: expected 400, got %d %s", attempt, recorder.Code, recorder.Body.String())
		}
	}
}

func TestLoginSpendsTheSMSBudgetOnlyWhenACodeIsSent(t *testing.T) {
	h := newFlowHarness(t)
	previous := authSMSSendIPLimiter
	authSMSSendIPLimiter = ratelimit.NewLimiter(1, time.Hour)
	t.Cleanup(func() { authSMSSendIPLimiter = previous })

	legacyEmail := h.email()
	if _, _, _, _, err := h.service.Register(context.Background(), legacyEmail, flowPassword, "Legacy", "User"); err != nil {
		t.Fatalf("seed legacy user: %v", err)
	}
	verifiedEmail, _ := h.signUp()
	ip := uniqueTestIP()
	login := func(email, password string) *httptest.ResponseRecorder {
		return send(h.router, http.MethodPost, "/api/auth/login", `{"email":"`+email+`","password":"`+password+`"}`, ip, nil)
	}

	for attempt := 1; attempt <= 3; attempt++ {
		if recorder := login(legacyEmail, flowPassword); recorder.Code != http.StatusOK {
			t.Fatalf("password-only login %d must not spend the SMS budget, got %d", attempt, recorder.Code)
		}
	}
	if recorder := login(verifiedEmail, "wrong-password"); recorder.Code != http.StatusUnauthorized {
		t.Fatalf("wrong password: %d", recorder.Code)
	}
	sentBefore := len(h.sender.Sent())
	if recorder := login(verifiedEmail, flowPassword); recorder.Code != http.StatusOK {
		t.Fatalf("first challenge login: %d %s", recorder.Code, recorder.Body.String())
	}
	if len(h.sender.Sent()) != sentBefore+1 {
		t.Fatal("expected exactly one code to be sent")
	}
	blocked := login(verifiedEmail, flowPassword)
	if blocked.Code != http.StatusTooManyRequests || len(h.sender.Sent()) != sentBefore+1 {
		t.Fatalf("second challenge login must be throttled before sending, got %d", blocked.Code)
	}
}
