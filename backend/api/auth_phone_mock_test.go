package api

import (
	"database/sql/driver"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/lib/pq"

	"github.com/AntVith/FinSight/backend/internal/ratelimit"
	"github.com/AntVith/FinSight/backend/internal/sms"
)

// These tests drive the SMS signup, login and profile handlers against sqlmock and the
// fake SMS sender, so they run in CI without a database.

const (
	mockPhoneNational = "(212) 555-0142"
	mockPhoneE164     = "+12125550142"

	mockUserByIDQuery   = `FROM finsight\.users\s+WHERE id`
	mockUserByEmailQ    = `FROM finsight\.users\s+WHERE email`
	mockActiveCodeQuery = `FROM finsight\.phone_verifications\s+WHERE user_id`
	mockCountSendsQuery = `SELECT COUNT\(\*\)\s+FROM finsight\.phone_verifications`
	mockInvalidateQuery = `SET consumed_at = \$3`
	mockInsertCodeQuery = `INSERT INTO finsight\.phone_verifications`
	mockConsumeQuery    = `SET consumed_at = \$2`
	mockAttemptQuery    = `SET attempts = attempts \+ 1`
	mockRefreshInsert   = `INSERT INTO finsight\.refresh_tokens`
	mockProfileSkip     = `SET profile_prompt_skip_count`
	mockSaveProfile     = `SET age_consent_personalization`
	mockSetPhone        = `SET phone_e164 = \$2, phone_verified_at = \$3`
	mockMarkVerified    = `SET phone_verified_at = \$2`
)

var mockVerificationColumns = []string{
	"id", "user_id", "purpose", "phone_e164", "code_hash", "salt", "expires_at", "attempts", "created_at", "consumed_at",
}

// capturedArg records a query argument so a test can rebuild the stored row the database would return.
type capturedArg struct{ value driver.Value }

func (captured *capturedArg) Match(value driver.Value) bool {
	captured.value = value
	return true
}

// sentCode is the hash and salt the service stored for a code it sent.
type sentCode struct {
	hash, salt capturedArg
}

func (stored *sentCode) row(userID int, purpose, phoneE164 string, attempts int) *sqlmock.Rows {
	now := time.Now()
	return sqlmock.NewRows(mockVerificationColumns).AddRow(
		7, userID, purpose, phoneE164, stored.hash.value, stored.salt.value,
		now.Add(10*time.Minute), attempts, now, nil,
	)
}

// expectCodeSent queues the queries sendCode runs and captures the stored hash and salt.
func expectCodeSent(mock sqlmock.Sqlmock) *sentCode {
	stored := &sentCode{}
	mock.ExpectQuery(mockActiveCodeQuery).WillReturnRows(sqlmock.NewRows(mockVerificationColumns))
	mock.ExpectQuery(mockCountSendsQuery).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(0))
	mock.ExpectExec(mockInvalidateQuery).WillReturnResult(sqlmock.NewResult(0, 0))
	mock.ExpectQuery(mockInsertCodeQuery).
		WithArgs(sqlmock.AnyArg(), sqlmock.AnyArg(), sqlmock.AnyArg(), &stored.hash, &stored.salt, sqlmock.AnyArg()).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(7))
	return stored
}

type mockUser struct {
	id            int
	phone         string
	phoneVerified bool
	dob           *time.Time
	consent       bool
	employment    string
	skips         int
}

func (user mockUser) rows(t *testing.T) *sqlmock.Rows {
	t.Helper()
	now := time.Now()
	var verifiedAt any
	if user.phoneVerified {
		verifiedAt = now
	}
	var dob any
	if user.dob != nil {
		dob = *user.dob
	}
	return sqlmock.NewRows(userDetailColumns).AddRow(
		user.id, fakeEmail, passwordHash(t), "Fake", "Person", false, now, now,
		user.phone, verifiedAt, dob, user.consent, false, "", nil,
		user.employment, "", "", pq.StringArray{}, user.skips,
	)
}

type mockedFlow struct {
	t      *testing.T
	router http.Handler
	mock   sqlmock.Sqlmock
	sender *sms.Fake
}

func newMockedFlow(t *testing.T) *mockedFlow {
	t.Helper()
	t.Setenv("REGISTRATION_ENABLED", "true")
	service := newTestService(t)
	sender := sms.NewFake()
	service.SetSMSSender(sender)
	return &mockedFlow{t: t, router: NewRouter(service), mock: useMockDB(t), sender: sender}
}

func (flow *mockedFlow) post(path, body string, headers map[string]string) *httptest.ResponseRecorder {
	return send(flow.router, http.MethodPost, path, body, uniqueTestIP(), headers)
}

func (flow *mockedFlow) lastCode() string {
	message, ok := flow.sender.Last()
	if !ok {
		flow.t.Fatal("expected an SMS to have been sent")
	}
	match := codePattern.FindStringSubmatch(message.Body)
	if match == nil {
		flow.t.Fatalf("no code in %q", message.Body)
	}
	return match[1]
}

// register signs up a fake user and returns the challenge token and the stored code.
func (flow *mockedFlow) register() (string, *sentCode) {
	flow.t.Helper()
	flow.mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(31))
	stored := expectCodeSent(flow.mock)
	recorder := flow.post("/api/auth/register", registerBody(fakeEmail, mockPhoneNational, nil), nil)
	if recorder.Code != http.StatusCreated {
		flow.t.Fatalf("register: %d %s", recorder.Code, recorder.Body.String())
	}
	return decodeMap(flow.t, recorder)["challenge_token"].(string), stored
}

func (flow *mockedFlow) verifyBody(challenge string) string {
	return fmt.Sprintf(`{"challenge_token":%q,"code":%q}`, challenge, flow.lastCode())
}

func TestMockRegisterThenVerifyIssuesTokens(t *testing.T) {
	flow := newMockedFlow(t)
	challenge, stored := flow.register()
	if strings.Contains(challenge, mockPhoneE164) || len(flow.sender.Sent()) != 1 {
		t.Fatalf("unexpected challenge %q or sends %d", challenge, len(flow.sender.Sent()))
	}

	flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 31, phone: mockPhoneE164}.rows(t))
	flow.mock.ExpectQuery(mockActiveCodeQuery).WillReturnRows(stored.row(31, "signup", mockPhoneE164, 0))
	flow.mock.ExpectQuery(mockAttemptQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
	flow.mock.ExpectExec(mockConsumeQuery).WillReturnResult(sqlmock.NewResult(0, 1))
	flow.mock.ExpectExec(mockMarkVerified).WillReturnResult(sqlmock.NewResult(0, 1))
	flow.mock.ExpectExec(mockRefreshInsert).WillReturnResult(sqlmock.NewResult(1, 1))
	flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(userRows(t, 31, fakeEmail))

	recorder := flow.post("/api/auth/verify-phone", flow.verifyBody(challenge), nil)
	body := decodeMap(t, recorder)
	if recorder.Code != http.StatusOK || body["status"] != "authenticated" || body["access_token"] == "" {
		t.Fatalf("expected tokens, got %d %v", recorder.Code, body)
	}
}

func TestMockVerifyRejectsAWrongCodeGenerically(t *testing.T) {
	flow := newMockedFlow(t)
	challenge, stored := flow.register()

	flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 31, phone: mockPhoneE164}.rows(t))
	flow.mock.ExpectQuery(mockActiveCodeQuery).WillReturnRows(stored.row(31, "signup", mockPhoneE164, 0))
	flow.mock.ExpectQuery(mockAttemptQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))

	body := fmt.Sprintf(`{"challenge_token":%q,"code":"000000"}`, challenge)
	if flow.lastCode() == "000000" {
		t.Skip("generated code collided with the wrong guess")
	}
	recorder := flow.post("/api/auth/verify-phone", body, nil)
	if recorder.Code != http.StatusBadRequest || !strings.Contains(errorMessage(t, recorder), "not correct or has expired") {
		t.Fatalf("expected the generic code error, got %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestMockRegisterFailureMapping(t *testing.T) {
	t.Run("email already registered", func(t *testing.T) {
		flow := newMockedFlow(t)
		flow.mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(&pq.Error{Code: "23505"})
		recorder := flow.post("/api/auth/register", registerBody(fakeEmail, mockPhoneNational, nil), nil)
		if recorder.Code != http.StatusConflict || errorMessage(t, recorder) != "email already registered" {
			t.Fatalf("got %d %s", recorder.Code, recorder.Body.String())
		}
	})
	t.Run("database failure is hidden", func(t *testing.T) {
		flow := newMockedFlow(t)
		flow.mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(errors.New("connection string leaked"))
		recorder := flow.post("/api/auth/register", registerBody(fakeEmail, mockPhoneNational, nil), nil)
		if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "registration failed" {
			t.Fatalf("got %d %s", recorder.Code, recorder.Body.String())
		}
	})
	t.Run("registration closed", func(t *testing.T) {
		flow := newMockedFlow(t)
		t.Setenv("REGISTRATION_ENABLED", "false")
		router := NewRouter(newTestService(t))
		recorder := send(router, http.MethodPost, "/api/auth/register", registerBody(fakeEmail, mockPhoneNational, nil), uniqueTestIP(), nil)
		if recorder.Code != http.StatusForbidden {
			t.Fatalf("got %d", recorder.Code)
		}
		_ = flow
	})
}

func TestMockResendCodeChallengeBudget(t *testing.T) {
	flow := newMockedFlow(t)
	challenge, _ := flow.register()
	body := fmt.Sprintf(`{"challenge_token":%q}`, challenge)

	flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 31, phone: mockPhoneE164}.rows(t))
	expectCodeSent(flow.mock)
	if recorder := flow.post("/api/auth/resend-code", body, nil); recorder.Code != http.StatusOK {
		t.Fatalf("resend: %d %s", recorder.Code, recorder.Body.String())
	}
	if len(flow.sender.Sent()) != 2 {
		t.Fatalf("expected a second send, got %d", len(flow.sender.Sent()))
	}

	previous := authResendChallengeLimiter
	authResendChallengeLimiter = ratelimit.NewLimiter(1, time.Hour)
	t.Cleanup(func() { authResendChallengeLimiter = previous })
	flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 31, phone: mockPhoneE164}.rows(t))
	expectCodeSent(flow.mock)
	if recorder := flow.post("/api/auth/resend-code", body, nil); recorder.Code != http.StatusOK {
		t.Fatalf("first budgeted resend: %d", recorder.Code)
	}
	if recorder := flow.post("/api/auth/resend-code", body, nil); recorder.Code != http.StatusTooManyRequests {
		t.Fatalf("second budgeted resend should be limited, got %d", recorder.Code)
	}
	if recorder := flow.post("/api/auth/resend-code", `{"challenge_token":"not-a-token"}`, nil); recorder.Code != http.StatusBadRequest {
		t.Fatalf("a bad challenge is a generic 400, got %d", recorder.Code)
	}
}

func TestMockLoginChallengeAndVerify(t *testing.T) {
	flow := newMockedFlow(t)
	loginBody := `{"email":"` + fakeEmail + `","password":"` + fakePassword + `"}`

	flow.mock.ExpectQuery(mockUserByEmailQ).WillReturnRows(mockUser{id: 31, phone: mockPhoneE164, phoneVerified: true}.rows(t))
	stored := expectCodeSent(flow.mock)
	recorder := flow.post("/api/auth/login", loginBody, nil)
	body := decodeMap(t, recorder)
	if recorder.Code != http.StatusOK || body["status"] != "challenge_required" || body["purpose"] != "login" || body["access_token"] != nil {
		t.Fatalf("expected a login challenge, got %d %v", recorder.Code, body)
	}

	flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 31, phone: mockPhoneE164, phoneVerified: true}.rows(t))
	flow.mock.ExpectQuery(mockActiveCodeQuery).WillReturnRows(stored.row(31, "login", mockPhoneE164, 0))
	flow.mock.ExpectQuery(mockAttemptQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
	flow.mock.ExpectExec(mockConsumeQuery).WillReturnResult(sqlmock.NewResult(0, 1))
	flow.mock.ExpectExec(mockRefreshInsert).WillReturnResult(sqlmock.NewResult(1, 1))
	flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(userRows(t, 31, fakeEmail))
	verified := flow.post("/api/auth/login/verify", flow.verifyBody(body["challenge_token"].(string)), nil)
	if verified.Code != http.StatusOK || decodeMap(t, verified)["access_token"] == "" {
		t.Fatalf("expected tokens, got %d %s", verified.Code, verified.Body.String())
	}
}

func TestMockLoginSpendsSMSBudgetOnlyForCodes(t *testing.T) {
	previous := authSMSSendIPLimiter
	authSMSSendIPLimiter = ratelimit.NewLimiter(1, time.Hour)
	t.Cleanup(func() { authSMSSendIPLimiter = previous })
	flow := newMockedFlow(t)
	ip := uniqueTestIP()
	loginBody := `{"email":"` + fakeEmail + `","password":"` + fakePassword + `"}`
	login := func() *httptest.ResponseRecorder {
		return send(flow.router, http.MethodPost, "/api/auth/login", loginBody, ip, nil)
	}

	for attempt := 0; attempt < 3; attempt++ {
		flow.mock.ExpectQuery(mockUserByEmailQ).WillReturnRows(mockUser{id: 8}.rows(t))
		flow.mock.ExpectExec(mockRefreshInsert).WillReturnResult(sqlmock.NewResult(1, 1))
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(userRows(t, 8, fakeEmail))
		if recorder := login(); recorder.Code != http.StatusOK {
			t.Fatalf("password-only login %d: %d", attempt, recorder.Code)
		}
	}
	flow.mock.ExpectQuery(mockUserByEmailQ).WillReturnRows(mockUser{id: 31, phone: mockPhoneE164, phoneVerified: true}.rows(t))
	expectCodeSent(flow.mock)
	if recorder := login(); recorder.Code != http.StatusOK {
		t.Fatalf("first code login: %d %s", recorder.Code, recorder.Body.String())
	}
	flow.mock.ExpectQuery(mockUserByEmailQ).WillReturnRows(mockUser{id: 31, phone: mockPhoneE164, phoneVerified: true}.rows(t))
	if recorder := login(); recorder.Code != http.StatusTooManyRequests || len(flow.sender.Sent()) != 1 {
		t.Fatalf("second code login must be limited before sending, got %d", recorder.Code)
	}
}

func TestMockRegisterValidationRejectsBeforeTouchingTheDatabase(t *testing.T) {
	flow := newMockedFlow(t)
	underage := time.Now().AddDate(-17, 0, 0).Format("2006-01-02")
	for name, overrides := range map[string]map[string]any{
		"no terms":     {"terms_accepted": nil},
		"underage":     {"date_of_birth": underage},
		"bad email":    {"email": "nope"},
		"bad phone":    {"phone": "123"},
		"blank name":   {"first_name": " "},
		"short secret": {"password": "short"},
	} {
		recorder := flow.post("/api/auth/register", registerBody(fakeEmail, mockPhoneNational, overrides), nil)
		if recorder.Code != http.StatusBadRequest {
			t.Fatalf("%s: expected 400, got %d %s", name, recorder.Code, recorder.Body.String())
		}
	}
	if len(flow.sender.Sent()) != 0 {
		t.Fatal("validation failures must not send SMS")
	}
}

// signedIn logs a legacy fake user in through the router and returns its bearer headers.
func (flow *mockedFlow) signedIn(userID int) map[string]string {
	flow.t.Helper()
	return signIn(flow.t, flow.router, flow.mock, userID, uniqueTestIP())
}

func (flow *mockedFlow) call(method, path, body string, headers map[string]string) *httptest.ResponseRecorder {
	return send(flow.router, method, path, body, uniqueTestIP(), headers)
}

func TestMockProfileRoutes(t *testing.T) {
	adult := time.Now().AddDate(-30, 0, 0)
	flow := newMockedFlow(t)
	headers := flow.signedIn(8)

	t.Run("get hides the dob and full phone", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8, phone: mockPhoneE164, phoneVerified: true, dob: &adult}.rows(t))
		recorder := flow.call(http.MethodGet, "/api/profile", "", headers)
		body := decodeMap(t, recorder)
		if recorder.Code != http.StatusOK || body["age"] != float64(30) || body["age_bracket"] != "25-34" ||
			strings.Contains(recorder.Body.String(), mockPhoneE164) || body["show_profile_prompt"] != true {
			t.Fatalf("unexpected profile %d %v", recorder.Code, body)
		}
	})
	t.Run("get for a vanished user is unauthorized", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(sqlmock.NewRows(userDetailColumns))
		if recorder := flow.call(http.MethodGet, "/api/profile", "", headers); recorder.Code != http.StatusUnauthorized {
			t.Fatalf("got %d", recorder.Code)
		}
	})
	t.Run("get database failure is a 500", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnError(errors.New("db down"))
		if recorder := flow.call(http.MethodGet, "/api/profile", "", headers); recorder.Code != http.StatusInternalServerError {
			t.Fatalf("got %d", recorder.Code)
		}
	})
	t.Run("skip records one dismissal", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8, phone: mockPhoneE164, phoneVerified: true}.rows(t))
		flow.mock.ExpectQuery(mockProfileSkip).WillReturnRows(sqlmock.NewRows([]string{"skips"}).AddRow(1))
		recorder := flow.call(http.MethodPut, "/api/profile", `{"skipped":true}`, headers)
		if body := decodeMap(t, recorder); recorder.Code != http.StatusOK || body["profile_prompt_skip_count"] != float64(1) {
			t.Fatalf("got %d %v", recorder.Code, body)
		}
	})
	t.Run("skip database failure", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8}.rows(t))
		flow.mock.ExpectQuery(mockProfileSkip).WillReturnError(errors.New("db down"))
		if recorder := flow.call(http.MethodPut, "/api/profile", `{"skipped":true}`, headers); recorder.Code != http.StatusInternalServerError {
			t.Fatalf("got %d", recorder.Code)
		}
	})
	t.Run("save answers with consent", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8, phone: mockPhoneE164, phoneVerified: true}.rows(t))
		flow.mock.ExpectExec(mockSaveProfile).WillReturnResult(sqlmock.NewResult(0, 1))
		recorder := flow.call(http.MethodPut, "/api/profile",
			`{"age_consent_personalization":true,"employment_status":"student","financial_goals":["invest"]}`, headers)
		body := decodeMap(t, recorder)
		if recorder.Code != http.StatusOK || body["employment_status"] != "student" || body["profile_completed"] != true {
			t.Fatalf("got %d %v", recorder.Code, body)
		}
	})
	t.Run("save database failure", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8}.rows(t))
		flow.mock.ExpectExec(mockSaveProfile).WillReturnError(errors.New("db down"))
		recorder := flow.call(http.MethodPut, "/api/profile", `{"age_consent_personalization":true,"income_range":"under_25k"}`, headers)
		if recorder.Code != http.StatusInternalServerError {
			t.Fatalf("got %d", recorder.Code)
		}
	})
	t.Run("validation failures", func(t *testing.T) {
		cases := map[string]struct {
			body string
			want string
		}{
			"answers without consent": {`{"employment_status":"student"}`, "personalization consent is required"},
			"value not allowed":       {`{"age_consent_personalization":true,"employment_status":"astronaut"}`, "not allowed"},
		}
		for name, tc := range cases {
			flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8}.rows(t))
			recorder := flow.call(http.MethodPut, "/api/profile", tc.body, headers)
			if recorder.Code != http.StatusBadRequest || !strings.Contains(errorMessage(t, recorder), tc.want) {
				t.Fatalf("%s: got %d %s", name, recorder.Code, recorder.Body.String())
			}
		}
	})
	t.Run("malformed body", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8}.rows(t))
		if recorder := flow.call(http.MethodPut, "/api/profile", `{`, headers); recorder.Code != http.StatusBadRequest {
			t.Fatalf("got %d", recorder.Code)
		}
	})
}

func TestMockAddPhoneStartAndVerify(t *testing.T) {
	flow := newMockedFlow(t)
	headers := flow.signedIn(8)

	flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8}.rows(t))
	stored := expectCodeSent(flow.mock)
	started := flow.call(http.MethodPost, "/api/profile/phone", fmt.Sprintf(`{"phone":%q}`, mockPhoneNational), headers)
	body := decodeMap(t, started)
	if started.Code != http.StatusOK || body["masked_phone"] == nil || strings.Contains(started.Body.String(), mockPhoneE164) {
		t.Fatalf("start: %d %v", started.Code, body)
	}

	verifyBody := fmt.Sprintf(`{"phone":%q,"code":%q}`, mockPhoneNational, flow.lastCode())
	flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8}.rows(t))
	flow.mock.ExpectQuery(mockActiveCodeQuery).WillReturnRows(stored.row(8, "add_phone", mockPhoneE164, 0))
	flow.mock.ExpectQuery(mockAttemptQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
	flow.mock.ExpectExec(mockConsumeQuery).WillReturnResult(sqlmock.NewResult(0, 1))
	flow.mock.ExpectExec(mockSetPhone).WillReturnResult(sqlmock.NewResult(0, 1))
	flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8, phone: mockPhoneE164, phoneVerified: true}.rows(t))
	verified := flow.call(http.MethodPost, "/api/profile/phone/verify", verifyBody, headers)
	if profileBody := decodeMap(t, verified); verified.Code != http.StatusOK || profileBody["phone_verified"] != true {
		t.Fatalf("verify: %d %v", verified.Code, profileBody)
	}
}

func TestMockAddPhoneErrors(t *testing.T) {
	flow := newMockedFlow(t)
	headers := flow.signedIn(8)
	phoneBody := fmt.Sprintf(`{"phone":%q}`, mockPhoneNational)

	t.Run("already verified is a conflict", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8, phone: mockPhoneE164, phoneVerified: true}.rows(t))
		if recorder := flow.call(http.MethodPost, "/api/profile/phone", phoneBody, headers); recorder.Code != http.StatusConflict {
			t.Fatalf("got %d", recorder.Code)
		}
	})
	t.Run("invalid phone is rejected", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8}.rows(t))
		if recorder := flow.call(http.MethodPost, "/api/profile/phone", `{"phone":"123"}`, headers); recorder.Code != http.StatusBadRequest {
			t.Fatalf("got %d", recorder.Code)
		}
	})
	t.Run("malformed start body", func(t *testing.T) {
		if recorder := flow.call(http.MethodPost, "/api/profile/phone", `{`, headers); recorder.Code != http.StatusBadRequest {
			t.Fatalf("got %d", recorder.Code)
		}
	})
	t.Run("verify needs phone and code", func(t *testing.T) {
		if recorder := flow.call(http.MethodPost, "/api/profile/phone/verify", `{"phone":"","code":""}`, headers); recorder.Code != http.StatusBadRequest {
			t.Fatalf("got %d", recorder.Code)
		}
		if recorder := flow.call(http.MethodPost, "/api/profile/phone/verify", `{`, headers); recorder.Code != http.StatusBadRequest {
			t.Fatalf("malformed: got %d", recorder.Code)
		}
	})
	t.Run("a wrong code is a 400 so the client does not refresh", func(t *testing.T) {
		flow.mock.ExpectQuery(mockUserByIDQuery).WillReturnRows(mockUser{id: 8}.rows(t))
		flow.mock.ExpectQuery(mockActiveCodeQuery).WillReturnRows(sqlmock.NewRows(mockVerificationColumns))
		recorder := flow.call(http.MethodPost, "/api/profile/phone/verify", fmt.Sprintf(`{"phone":%q,"code":"123456"}`, mockPhoneNational), headers)
		if recorder.Code != http.StatusBadRequest || !strings.Contains(errorMessage(t, recorder), "not correct or has expired") {
			t.Fatalf("got %d %s", recorder.Code, recorder.Body.String())
		}
	})
	t.Run("routes require a bearer token", func(t *testing.T) {
		if recorder := flow.call(http.MethodPost, "/api/profile/phone", phoneBody, nil); recorder.Code != http.StatusUnauthorized {
			t.Fatalf("got %d", recorder.Code)
		}
	})
}
