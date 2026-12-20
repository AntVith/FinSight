package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/lib/pq"

	"github.com/AntVith/FinSight/backend/db/repository"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
)

// These tests drive signup and the profile routes against sqlmock, so they run in CI
// without a database.

const (
	signupDOB      = "1990-04-12"
	signupPhone    = "+12125550142"
	signupPhoneRaw = "(212) 555-0142"

	userByIDQuery      = `FROM finsight\.users\s+WHERE id`
	insertUserQuery    = `INSERT INTO finsight\.users`
	insertRefreshQuery = `INSERT INTO finsight\.refresh_tokens`
	saveProfileQuery   = `SET age_consent_personalization`
	skipProfileQuery   = `SET profile_prompt_skip_count`
)

func signupBody(overrides map[string]any) string {
	body := map[string]any{
		"first_name": "Fake", "last_name": "Person", "email": fakeEmail, "password": fakePassword,
		"phone": signupPhoneRaw, "date_of_birth": signupDOB, "terms_accepted": true,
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

func decodeMap(t *testing.T, recorder *httptest.ResponseRecorder) map[string]any {
	t.Helper()
	var decoded map[string]any
	decodeJSON(t, recorder, &decoded)
	return decoded
}

func TestRegisterReturnsLoginEnvelopeAndStoresNormalizedPhone(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "true")
	router := newTestRouter(t)
	mock := useMockDB(t)
	mock.ExpectQuery(insertUserQuery).
		WithArgs(fakeEmail, sqlmock.AnyArg(), "Fake", "Person", signupPhone, sqlmock.AnyArg(), true, false, "v1-sandbox", sqlmock.AnyArg()).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(61))
	mock.ExpectExec(insertRefreshQuery).WillReturnResult(sqlmock.NewResult(1, 1))

	recorder := send(router, http.MethodPost, "/api/auth/register", signupBody(map[string]any{"age_consent_personalization": true}), uniqueTestIP(), nil)
	if recorder.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d %s", recorder.Code, recorder.Body.String())
	}
	body := decodeMap(t, recorder)
	for _, key := range []string{"access_token", "refresh_token", "token_type", "expires_in", "user"} {
		if _, present := body[key]; !present {
			t.Fatalf("envelope missing %q: %v", key, body)
		}
	}
	for _, forbidden := range []string{"status", "date_of_birth", "phone", "challenge_token"} {
		if _, present := body[forbidden]; present {
			t.Fatalf("envelope must not contain %q: %v", forbidden, body)
		}
	}
	if strings.Contains(recorder.Body.String(), signupDOB) || strings.Contains(recorder.Body.String(), "2125550142") {
		t.Fatalf("response leaked the date of birth or phone: %s", recorder.Body.String())
	}
}

func TestRegisterWithoutPhoneStoresNone(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "true")
	router := newTestRouter(t)
	mock := useMockDB(t)
	mock.ExpectQuery(insertUserQuery).
		WithArgs(fakeEmail, sqlmock.AnyArg(), "Fake", "Person", "", sqlmock.AnyArg(), false, false, "v1-sandbox", sqlmock.AnyArg()).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(62))
	mock.ExpectExec(insertRefreshQuery).WillReturnResult(sqlmock.NewResult(1, 1))

	recorder := send(router, http.MethodPost, "/api/auth/register", signupBody(map[string]any{"phone": nil}), uniqueTestIP(), nil)
	if recorder.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestRegisterNormalizesEveryPhoneFormatToOneNumber(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "true")
	router := newTestRouter(t)
	mock := useMockDB(t)
	formats := []string{signupPhone, "+1 212 555 0142", "212-555-0142", "(212) 555-0142", "2125550142"}
	for range formats {
		mock.ExpectQuery(insertUserQuery).
			WithArgs(fakeEmail, sqlmock.AnyArg(), "Fake", "Person", signupPhone, sqlmock.AnyArg(), false, false, "v1-sandbox", sqlmock.AnyArg()).
			WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(63))
		mock.ExpectExec(insertRefreshQuery).WillReturnResult(sqlmock.NewResult(1, 1))
	}
	for _, format := range formats {
		recorder := send(router, http.MethodPost, "/api/auth/register", signupBody(map[string]any{"phone": format}), uniqueTestIP(), nil)
		if recorder.Code != http.StatusCreated {
			t.Fatalf("format %q: %d %s", format, recorder.Code, recorder.Body.String())
		}
	}
}

func TestRegisterValidationMessages(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "true")
	router := newTestRouter(t)
	useMockDB(t) // validation must fail before any query: no expectations are set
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
		{"missing first name", map[string]any{"first_name": nil}, "first and last name are required"},
		{"bad email", map[string]any{"email": "not-an-email"}, "invalid email address"},
		{"short password", map[string]any{"password": "short"}, "password must be at least"},
		{"underage", map[string]any{"date_of_birth": underage}, "You must be 18 or older to create an account"},
		{"future dob", map[string]any{"date_of_birth": "2999-01-01"}, "enter a valid date of birth"},
		{"garbage dob", map[string]any{"date_of_birth": "yesterday"}, "enter a valid date of birth"},
		{"missing dob", map[string]any{"date_of_birth": nil}, "enter a valid date of birth"},
		{"seven digit phone", map[string]any{"phone": "5550100"}, "enter a valid US or Canadian phone number"},
		{"letters phone", map[string]any{"phone": "abc"}, "enter a valid US or Canadian phone number"},
		{"uk phone", map[string]any{"phone": "+442071838750"}, "enter a valid US or Canadian phone number"},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			recorder := send(router, http.MethodPost, "/api/auth/register", signupBody(testCase.overrides), uniqueTestIP(), nil)
			if recorder.Code != http.StatusBadRequest || !strings.Contains(errorMessage(t, recorder), testCase.wantMsg) {
				t.Fatalf("expected 400 containing %q, got %d %s", testCase.wantMsg, recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestRegisterFailureLogsContainNoSensitiveValues(t *testing.T) {
	t.Setenv("REGISTRATION_ENABLED", "true")
	var captured bytes.Buffer
	previousWriter := log.Writer()
	log.SetOutput(&captured)
	t.Cleanup(func() { log.SetOutput(previousWriter) })

	router := newTestRouter(t)
	mock := useMockDB(t)
	mock.ExpectQuery(insertUserQuery).WillReturnError(errors.New("db down"))
	recorder := send(router, http.MethodPost, "/api/auth/register", signupBody(nil), uniqueTestIP(), nil)
	if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "registration failed" {
		t.Fatalf("expected generic 500, got %d %s", recorder.Code, recorder.Body.String())
	}
	logs := captured.String()
	for _, secret := range []string{signupDOB, signupPhone, "2125550142", signupPhoneRaw, fakePassword} {
		if strings.Contains(logs, secret) || strings.Contains(recorder.Body.String(), secret) {
			t.Fatalf("sensitive value %q leaked: logs=%q body=%q", secret, logs, recorder.Body.String())
		}
	}
}

func TestWriteRegisterErrorMapping(t *testing.T) {
	cases := []struct {
		name     string
		err      error
		wantCode int
		wantMsg  string
	}{
		{"email taken", repository.ErrEmailTaken, http.StatusConflict, "email already registered"},
		{"underage", finsightAuth.ErrUnderage, http.StatusBadRequest, "You must be 18 or older to create an account"},
		{"invalid phone", finsightAuth.ErrInvalidPhone, http.StatusBadRequest, "enter a valid US or Canadian phone number"},
		{"unexpected", errors.New("boom"), http.StatusInternalServerError, "registration failed"},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			writeRegisterError(recorder, testCase.err)
			if recorder.Code != testCase.wantCode || errorMessage(t, recorder) != testCase.wantMsg {
				t.Fatalf("got %d %s", recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestLoginIsRateLimitedPerIP(t *testing.T) {
	router := newTestRouter(t)
	ip, other := uniqueTestIP(), uniqueTestIP()
	for attempt := 1; attempt <= 10; attempt++ {
		if recorder := send(router, http.MethodPost, "/api/auth/login", `{}`, ip, nil); recorder.Code != http.StatusBadRequest {
			t.Fatalf("attempt %d: expected 400, got %d", attempt, recorder.Code)
		}
	}
	if blocked := send(router, http.MethodPost, "/api/auth/login", `{}`, ip, nil); blocked.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 on the eleventh attempt, got %d", blocked.Code)
	}
	if allowed := send(router, http.MethodPost, "/api/auth/login", `{}`, other, nil); allowed.Code != http.StatusBadRequest {
		t.Fatalf("a different IP must not be limited, got %d", allowed.Code)
	}
}

func TestLegacyVerifyRoutesAreNotMounted(t *testing.T) {
	router := newTestRouter(t)
	for _, path := range []string{
		"/api/auth/verify-phone", "/api/auth/resend-code", "/api/auth/login/verify",
		"/api/profile/phone", "/api/profile/phone/verify",
	} {
		if recorder := send(router, http.MethodPost, path, `{}`, uniqueTestIP(), nil); recorder.Code != http.StatusNotFound && recorder.Code != http.StatusMethodNotAllowed {
			t.Fatalf("%s should not exist, got %d", path, recorder.Code)
		}
	}
}

// ---- profile routes ----

var profileUserColumns = []string{
	"id", "email", "password_hash", "first_name", "last_name", "email_verified", "created_at", "updated_at",
	"phone_e164", "date_of_birth", "age_consent_personalization", "marketing_consent",
	"terms_accepted_version", "terms_accepted_at", "employment_status", "income_range", "referral_source",
	"financial_goals", "profile_prompt_skip_count",
}

type profileFixture struct {
	id         int
	phone      string
	dob        *time.Time
	consent    bool
	employment string
	goals      []string
	skips      int
}

func (user profileFixture) rows(t *testing.T) *sqlmock.Rows {
	t.Helper()
	now := time.Now()
	var dob any
	if user.dob != nil {
		dob = *user.dob
	}
	return sqlmock.NewRows(profileUserColumns).AddRow(
		user.id, fakeEmail, passwordHash(t), "Fake", "Person", false, now, now,
		user.phone, dob, user.consent, false, "", nil,
		user.employment, "", "", pq.StringArray(user.goals), user.skips,
	)
}

func TestProfileRoutesRequireAuth(t *testing.T) {
	router := newTestRouter(t)
	for _, method := range []string{http.MethodGet, http.MethodPut} {
		if recorder := send(router, method, "/api/profile", `{}`, uniqueTestIP(), nil); recorder.Code != http.StatusUnauthorized {
			t.Fatalf("%s without a token: expected 401, got %d", method, recorder.Code)
		}
	}
}

func TestGetProfileShapeAndOwnerOnlyPhone(t *testing.T) {
	adult := time.Now().AddDate(-30, 0, -1)
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, uniqueTestIP())

	mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8, phone: signupPhone, dob: &adult}.rows(t))
	recorder := send(router, http.MethodGet, "/api/profile", "", uniqueTestIP(), headers)
	if recorder.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d %s", recorder.Code, recorder.Body.String())
	}
	body := decodeMap(t, recorder)
	wantKeys := []string{
		"first_name", "last_name", "email", "phone", "age", "age_bracket", "age_consent_personalization",
		"marketing_consent", "employment_status", "income_range", "referral_source", "financial_goals",
		"profile_prompt_skip_count", "profile_completed", "show_profile_prompt",
	}
	if len(body) != len(wantKeys) {
		t.Fatalf("expected exactly %d fields, got %v", len(wantKeys), body)
	}
	for _, key := range wantKeys {
		if _, present := body[key]; !present {
			t.Fatalf("profile missing %q: %v", key, body)
		}
	}
	if body["phone"] != signupPhone || body["age"] != float64(30) || body["age_bracket"] != "25-34" ||
		body["show_profile_prompt"] != true || body["profile_completed"] != false || body["last_name"] != "Person" {
		t.Fatalf("unexpected profile: %v", body)
	}
	if _, present := body["date_of_birth"]; present || strings.Contains(recorder.Body.String(), "1996") {
		t.Fatalf("profile leaked the date of birth: %s", recorder.Body.String())
	}
	if goals, ok := body["financial_goals"].([]any); !ok || len(goals) != 0 {
		t.Fatalf("financial_goals should be an empty array: %v", body["financial_goals"])
	}
}

func TestGetProfileLegacyUserHasNoAgeOrPhone(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, uniqueTestIP())
	mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8}.rows(t))
	body := decodeMap(t, send(router, http.MethodGet, "/api/profile", "", uniqueTestIP(), headers))
	if body["age"] != nil || body["age_bracket"] != nil || body["phone"] != nil || body["show_profile_prompt"] != true {
		t.Fatalf("unexpected legacy profile: %v", body)
	}
}

func TestProfileHidesThePromptWhenAnsweredOrSkippedTwice(t *testing.T) {
	cases := map[string]profileFixture{
		"two skips":       {id: 8, skips: 2},
		"answer stored":   {id: 8, employment: "student", consent: true},
		"goals stored":    {id: 8, goals: []string{"invest"}, consent: true},
		"one skip so far": {id: 8, skips: 1},
	}
	want := map[string]bool{"two skips": false, "answer stored": false, "goals stored": false, "one skip so far": true}
	for name, fixture := range cases {
		t.Run(name, func(t *testing.T) {
			router := newTestRouter(t)
			mock := useMockDB(t)
			headers := signIn(t, router, mock, 8, uniqueTestIP())
			mock.ExpectQuery(userByIDQuery).WillReturnRows(fixture.rows(t))
			body := decodeMap(t, send(router, http.MethodGet, "/api/profile", "", uniqueTestIP(), headers))
			if body["show_profile_prompt"] != want[name] {
				t.Fatalf("show_profile_prompt = %v, want %v (%v)", body["show_profile_prompt"], want[name], body)
			}
		})
	}
}

func TestProfileRoutesDatabaseAndMissingUserOutcomes(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, uniqueTestIP())

	mock.ExpectQuery(userByIDQuery).WillReturnRows(sqlmock.NewRows(profileUserColumns))
	if recorder := send(router, http.MethodGet, "/api/profile", "", uniqueTestIP(), headers); recorder.Code != http.StatusUnauthorized {
		t.Fatalf("vanished user: expected 401, got %d", recorder.Code)
	}
	mock.ExpectQuery(userByIDQuery).WillReturnError(errors.New("db down"))
	if recorder := send(router, http.MethodGet, "/api/profile", "", uniqueTestIP(), headers); recorder.Code != http.StatusInternalServerError {
		t.Fatalf("db failure: expected 500, got %d", recorder.Code)
	}
}

func TestPutProfileSkipRecordsOneDismissalAndIgnoresOtherFields(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, uniqueTestIP())

	mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8}.rows(t))
	mock.ExpectQuery(skipProfileQuery).WithArgs(8, 2).WillReturnRows(sqlmock.NewRows([]string{"skips"}).AddRow(1))
	recorder := send(router, http.MethodPut, "/api/profile", `{"skipped":true,"employment_status":"student","age_consent_personalization":true}`, uniqueTestIP(), headers)
	body := decodeMap(t, recorder)
	if recorder.Code != http.StatusOK || body["profile_prompt_skip_count"] != float64(1) || body["employment_status"] != nil {
		t.Fatalf("skip: %d %v", recorder.Code, body)
	}

	// The database caps the counter at 2, so a third skip reports 2 and hides the prompt.
	mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8, skips: 2}.rows(t))
	mock.ExpectQuery(skipProfileQuery).WithArgs(8, 2).WillReturnRows(sqlmock.NewRows([]string{"skips"}).AddRow(2))
	body = decodeMap(t, send(router, http.MethodPut, "/api/profile", `{"skipped":true}`, uniqueTestIP(), headers))
	if body["profile_prompt_skip_count"] != float64(2) || body["show_profile_prompt"] != false {
		t.Fatalf("capped skip: %v", body)
	}

	mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8}.rows(t))
	mock.ExpectQuery(skipProfileQuery).WillReturnError(errors.New("db down"))
	if recorder := send(router, http.MethodPut, "/api/profile", `{"skipped":true}`, uniqueTestIP(), headers); recorder.Code != http.StatusInternalServerError {
		t.Fatalf("skip db failure: %d", recorder.Code)
	}
}

func TestPutProfileSavesAnswersWithConsentAtomically(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, uniqueTestIP())

	mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8}.rows(t))
	mock.ExpectExec(saveProfileQuery).
		WithArgs(8, true, "student", "under_25k", "search", pq.Array([]string{"invest", "build_credit"}), "Fake", "Person", "", false).
		WillReturnResult(sqlmock.NewResult(0, 1))
	recorder := send(router, http.MethodPut, "/api/profile",
		`{"age_consent_personalization":true,"employment_status":"student","income_range":"under_25k","referral_source":"search","financial_goals":["invest","build_credit"]}`,
		uniqueTestIP(), headers)
	body := decodeMap(t, recorder)
	if recorder.Code != http.StatusOK || body["employment_status"] != "student" || body["profile_completed"] != true || body["show_profile_prompt"] != false {
		t.Fatalf("save: %d %v", recorder.Code, body)
	}

	// A partial update keeps stored answers; consent already stored satisfies the gate.
	mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8, consent: true, employment: "student"}.rows(t))
	mock.ExpectExec(saveProfileQuery).
		WithArgs(8, true, "student", "150k_plus", "", pq.Array([]string(nil)), "Fake", "Person", "", false).
		WillReturnResult(sqlmock.NewResult(0, 1))
	body = decodeMap(t, send(router, http.MethodPut, "/api/profile", `{"income_range":"150k_plus"}`, uniqueTestIP(), headers))
	if body["income_range"] != "150k_plus" || body["employment_status"] != "student" {
		t.Fatalf("partial update: %v", body)
	}

	// Withdrawing consent clears every stored answer in the same write.
	mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8, consent: true, employment: "student"}.rows(t))
	mock.ExpectExec(saveProfileQuery).
		WithArgs(8, false, "", "", "", pq.Array([]string(nil)), "Fake", "Person", "", false).
		WillReturnResult(sqlmock.NewResult(0, 1))
	body = decodeMap(t, send(router, http.MethodPut, "/api/profile", `{"age_consent_personalization":false}`, uniqueTestIP(), headers))
	if body["employment_status"] != nil || body["age_consent_personalization"] != false {
		t.Fatalf("withdraw: %v", body)
	}

	mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8}.rows(t))
	mock.ExpectExec(saveProfileQuery).WillReturnError(errors.New("db down"))
	if recorder := send(router, http.MethodPut, "/api/profile", `{"age_consent_personalization":true,"income_range":"under_25k"}`, uniqueTestIP(), headers); recorder.Code != http.StatusInternalServerError {
		t.Fatalf("save db failure: %d", recorder.Code)
	}
}

func TestPutProfileUpdatesAccountDetails(t *testing.T) {
	cases := map[string]struct {
		body      string
		wantFirst string
		wantLast  string
		wantPhone string
		wantMkt   bool
	}{
		"marketing consent": {`{"marketing_consent":true}`, "Fake", "Person", signupPhone, true},
		"first name":        {`{"first_name":"  Grace "}`, "Grace", "Person", signupPhone, false},
		"last name":         {`{"last_name":"Hopper"}`, "Fake", "Hopper", signupPhone, false},
		"phone normalized":  {`{"phone":"(212) 555-0199"}`, "Fake", "Person", "+12125550199", false},
		"phone cleared":     {`{"phone":""}`, "Fake", "Person", "", false},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			router := newTestRouter(t)
			mock := useMockDB(t)
			headers := signIn(t, router, mock, 8, uniqueTestIP())
			mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8, phone: signupPhone}.rows(t))
			mock.ExpectExec(saveProfileQuery).
				WithArgs(8, false, "", "", "", pq.Array([]string(nil)), testCase.wantFirst, testCase.wantLast, testCase.wantPhone, testCase.wantMkt).
				WillReturnResult(sqlmock.NewResult(0, 1))
			recorder := send(router, http.MethodPut, "/api/profile", testCase.body, uniqueTestIP(), headers)
			body := decodeMap(t, recorder)
			wantPhone := any(testCase.wantPhone)
			if testCase.wantPhone == "" {
				wantPhone = nil
			}
			if recorder.Code != http.StatusOK || body["first_name"] != testCase.wantFirst || body["last_name"] != testCase.wantLast ||
				body["phone"] != wantPhone || body["marketing_consent"] != testCase.wantMkt {
				t.Fatalf("update: %d %v", recorder.Code, body)
			}
		})
	}
}

func TestPutProfileRejectsBadPhoneAndBlankNames(t *testing.T) {
	cases := map[string]struct{ body, want string }{
		"invalid phone": {`{"phone":"12345"}`, "enter a valid US or Canadian phone number"},
		"blank first":   {`{"first_name":"   "}`, "cannot be blank"},
		"empty last":    {`{"last_name":""}`, "cannot be blank"},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			router := newTestRouter(t)
			mock := useMockDB(t)
			headers := signIn(t, router, mock, 8, uniqueTestIP())
			mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8}.rows(t))
			recorder := send(router, http.MethodPut, "/api/profile", testCase.body, uniqueTestIP(), headers)
			if recorder.Code != http.StatusBadRequest || !strings.Contains(errorMessage(t, recorder), testCase.want) {
				t.Fatalf("expected 400 containing %q, got %d %s", testCase.want, recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestPutProfileValidationFailuresWriteNothing(t *testing.T) {
	cases := map[string]struct {
		fixture profileFixture
		body    string
		want    string
	}{
		"answers without consent": {profileFixture{id: 8}, `{"employment_status":"student"}`, "consent is required"},
		"bad employment":          {profileFixture{id: 8, consent: true}, `{"employment_status":"astronaut"}`, "not allowed"},
		"bad income":              {profileFixture{id: 8, consent: true}, `{"income_range":"a_lot"}`, "not allowed"},
		"bad referral":            {profileFixture{id: 8, consent: true}, `{"referral_source":"billboard","employment_status":"student"}`, "not allowed"},
		"bad goal":                {profileFixture{id: 8, consent: true}, `{"financial_goals":["invest","get_rich"]}`, "not allowed"},
		"too many goals":          {profileFixture{id: 8, consent: true}, `{"financial_goals":["invest","pay_off_debt","save_for_home","build_credit","budget_better","track_spending"]}`, "not allowed"},
		"duplicate goals":         {profileFixture{id: 8, consent: true}, `{"financial_goals":["invest","invest"]}`, "not allowed"},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			router := newTestRouter(t)
			mock := useMockDB(t)
			headers := signIn(t, router, mock, 8, uniqueTestIP())
			mock.ExpectQuery(userByIDQuery).WillReturnRows(testCase.fixture.rows(t))
			recorder := send(router, http.MethodPut, "/api/profile", testCase.body, uniqueTestIP(), headers)
			if recorder.Code != http.StatusBadRequest || !strings.Contains(errorMessage(t, recorder), testCase.want) {
				t.Fatalf("expected 400 containing %q, got %d %s", testCase.want, recorder.Code, recorder.Body.String())
			}
		})
	}

	t.Run("malformed and wrong typed bodies", func(t *testing.T) {
		router := newTestRouter(t)
		mock := useMockDB(t)
		headers := signIn(t, router, mock, 8, uniqueTestIP())
		for _, body := range []string{`{`, `{"employment_status":5}`} {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8}.rows(t))
			if recorder := send(router, http.MethodPut, "/api/profile", body, uniqueTestIP(), headers); recorder.Code != http.StatusBadRequest {
				t.Fatalf("%s: expected 400, got %d", body, recorder.Code)
			}
		}
	})
}

func TestProfileOwnerIsolationUsesTheTokenUserOnly(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, uniqueTestIP())

	// A user_id in the body is ignored: the lookup and the write both target user 8.
	mock.ExpectQuery(userByIDQuery).WithArgs(8).WillReturnRows(profileFixture{id: 8}.rows(t))
	mock.ExpectExec(saveProfileQuery).
		WithArgs(8, true, "student", "", "", pq.Array([]string(nil)), "Fake", "Person", "", false).
		WillReturnResult(sqlmock.NewResult(0, 1))
	recorder := send(router, http.MethodPut, "/api/profile", `{"user_id":99,"age_consent_personalization":true,"employment_status":"student"}`, uniqueTestIP(), headers)
	if recorder.Code != http.StatusOK || decodeMap(t, recorder)["email"] != fakeEmail {
		t.Fatalf("expected the token user's profile, got %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestProfileResponsesCarryOnlyDocumentedFields(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, uniqueTestIP())
	mock.ExpectQuery(userByIDQuery).WillReturnRows(profileFixture{id: 8, phone: signupPhone}.rows(t))
	recorder := send(router, http.MethodGet, "/api/profile", "", uniqueTestIP(), headers)
	for _, undocumented := range []string{"masked_phone", "phone_verified", "***-***-"} {
		if strings.Contains(recorder.Body.String(), undocumented) {
			t.Fatalf("profile contains undocumented field %q: %s", undocumented, recorder.Body.String())
		}
	}
}
