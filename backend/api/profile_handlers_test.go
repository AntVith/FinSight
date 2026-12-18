package api

import (
	"bytes"
	"context"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/phone"
)

// profileSession is a signed-in fake user with its bearer header.
type profileSession struct {
	email   string
	e164    string
	headers map[string]string
}

func (h *flowHarness) login(email string) map[string]string {
	h.t.Helper()
	recorder := h.post("/api/auth/login", `{"email":"`+email+`","password":"`+flowPassword+`"}`)
	body := decodeMap(h.t, recorder)
	if recorder.Code != http.StatusOK {
		h.t.Fatalf("login: %d %v", recorder.Code, body)
	}
	if token, ok := body["access_token"].(string); ok {
		return map[string]string{"Authorization": "Bearer " + token}
	}
	challenge := body["challenge_token"].(string)
	verified := decodeMap(h.t, h.post("/api/auth/login/verify", fmt.Sprintf(`{"challenge_token":%q,"code":%q}`, challenge, h.lastCode())))
	return map[string]string{"Authorization": "Bearer " + verified["access_token"].(string)}
}

func (h *flowHarness) verifiedSession() profileSession {
	h.t.Helper()
	email, e164 := h.signUp()
	h.sender.Reset()
	headers := h.login(email)
	h.sender.Reset()
	return profileSession{email: email, e164: e164, headers: headers}
}

func (h *flowHarness) legacySession() profileSession {
	h.t.Helper()
	email := h.email()
	if _, _, _, _, err := h.service.Register(context.Background(), email, flowPassword, "Legacy", "User"); err != nil {
		h.t.Fatalf("seed legacy user: %v", err)
	}
	return profileSession{email: email, headers: h.login(email)}
}

func (h *flowHarness) call(method, path, body string, session profileSession) *httptest.ResponseRecorder {
	return send(h.router, method, path, body, uniqueTestIP(), session.headers)
}

func storedProfileRow(t *testing.T, email string) *repository.User {
	t.Helper()
	user, err := repository.GetUserDetailsByEmail(context.Background(), email)
	if err != nil || user == nil {
		t.Fatalf("load user: %v", err)
	}
	return user
}

func TestProfileRoutesRequireAuth(t *testing.T) {
	router := newTestRouter(t)
	for _, route := range []struct{ method, path string }{
		{http.MethodGet, "/api/profile"}, {http.MethodPut, "/api/profile"},
		{http.MethodPost, "/api/profile/phone"}, {http.MethodPost, "/api/profile/phone/verify"},
	} {
		recorder := send(router, route.method, route.path, `{}`, uniqueTestIP(), nil)
		if recorder.Code != http.StatusUnauthorized {
			t.Fatalf("%s %s without auth: %d", route.method, route.path, recorder.Code)
		}
	}
}

func TestGetProfileShapeHidesDOBAndFullPhone(t *testing.T) {
	h := newFlowHarness(t)
	session := h.verifiedSession()
	recorder := h.call(http.MethodGet, "/api/profile", "", session)
	if recorder.Code != http.StatusOK {
		t.Fatalf("get: %d %s", recorder.Code, recorder.Body.String())
	}
	body := decodeMap(t, recorder)
	if body["masked_phone"] != phone.Mask(session.e164) || body["phone_verified"] != true || body["last_name"] != "Person" {
		t.Fatalf("unexpected profile: %v", body)
	}
	if body["age"] == nil || body["age_bracket"] == nil || body["show_profile_prompt"] != true || body["profile_completed"] != false {
		t.Fatalf("expected derived age and an open prompt: %v", body)
	}
	if _, present := body["date_of_birth"]; present || strings.Contains(recorder.Body.String(), flowDOB) || strings.Contains(recorder.Body.String(), session.e164) {
		t.Fatalf("profile leaked DOB or full phone: %s", recorder.Body.String())
	}
	if goals, ok := body["financial_goals"].([]any); !ok || len(goals) != 0 {
		t.Fatalf("financial_goals should be an empty array: %v", body["financial_goals"])
	}
}

func TestGetProfileLegacyUserHasNoAgeAndNoPrompt(t *testing.T) {
	h := newFlowHarness(t)
	body := decodeMap(t, h.call(http.MethodGet, "/api/profile", "", h.legacySession()))
	if body["age"] != nil || body["masked_phone"] != nil || body["phone_verified"] != false || body["show_profile_prompt"] != false {
		t.Fatalf("unexpected legacy profile: %v", body)
	}
}

func TestPutProfileValidationStoresNothing(t *testing.T) {
	h := newFlowHarness(t)
	session := h.verifiedSession()
	consent := h.call(http.MethodPut, "/api/profile", `{"age_consent_personalization":true}`, session)
	if consent.Code != http.StatusOK {
		t.Fatalf("grant consent: %d %s", consent.Code, consent.Body.String())
	}
	cases := map[string]string{
		"bad employment":  `{"employment_status":"astronaut","income_range":"under_25k"}`,
		"bad income":      `{"income_range":"a_lot"}`,
		"bad referral":    `{"referral_source":"billboard","employment_status":"student"}`,
		"bad goal":        `{"financial_goals":["invest","get_rich"],"employment_status":"student"}`,
		"too many goals":  `{"financial_goals":["invest","pay_off_debt","save_for_home","build_credit","budget_better","track_spending"]}`,
		"duplicate goals": `{"financial_goals":["invest","invest"]}`,
		"wrong type":      `{"employment_status":5}`,
	}
	for name, body := range cases {
		t.Run(name, func(t *testing.T) {
			if recorder := h.call(http.MethodPut, "/api/profile", body, session); recorder.Code != http.StatusBadRequest {
				t.Fatalf("expected 400, got %d %s", recorder.Code, recorder.Body.String())
			}
			user := storedProfileRow(t, session.email)
			if user.EmploymentStatus != "" || user.IncomeRange != "" || user.ReferralSource != "" || len(user.FinancialGoals) != 0 {
				t.Fatalf("a failed request stored data: %+v", user)
			}
		})
	}
}

func TestPutProfileConsentGate(t *testing.T) {
	h := newFlowHarness(t)
	session := h.verifiedSession()

	denied := h.call(http.MethodPut, "/api/profile", `{"employment_status":"student"}`, session)
	if denied.Code != http.StatusBadRequest || !strings.Contains(errorMessage(t, denied), "consent") {
		t.Fatalf("answers without consent: %d %s", denied.Code, denied.Body.String())
	}
	if user := storedProfileRow(t, session.email); user.EmploymentStatus != "" || user.AgeConsentPersonalization {
		t.Fatalf("denied request stored data: %+v", user)
	}

	granted := h.call(http.MethodPut, "/api/profile", `{"age_consent_personalization":true,"employment_status":"student","income_range":"under_25k","referral_source":"search","financial_goals":["invest","build_credit"]}`, session)
	body := decodeMap(t, granted)
	if granted.Code != http.StatusOK || body["employment_status"] != "student" || body["profile_completed"] != true || body["show_profile_prompt"] != false {
		t.Fatalf("consent plus answers: %d %v", granted.Code, body)
	}

	partial := decodeMap(t, h.call(http.MethodPut, "/api/profile", `{"income_range":"150k_plus"}`, session))
	if partial["income_range"] != "150k_plus" || partial["employment_status"] != "student" {
		t.Fatalf("partial update should keep stored answers: %v", partial)
	}

	withdrawn := decodeMap(t, h.call(http.MethodPut, "/api/profile", `{"age_consent_personalization":false}`, session))
	if withdrawn["employment_status"] != nil || withdrawn["age_consent_personalization"] != false {
		t.Fatalf("withdrawing consent should clear answers: %v", withdrawn)
	}
}

func TestPutProfileSkipCountCapsAndStoresNothingElse(t *testing.T) {
	h := newFlowHarness(t)
	session := h.verifiedSession()
	for expected := 1; expected <= 2; expected++ {
		body := decodeMap(t, h.call(http.MethodPut, "/api/profile", `{"skipped":true,"employment_status":"student","age_consent_personalization":true}`, session))
		if int(body["profile_prompt_skip_count"].(float64)) != expected {
			t.Fatalf("skip %d: %v", expected, body)
		}
	}
	body := decodeMap(t, h.call(http.MethodPut, "/api/profile", `{"skipped":true}`, session))
	if body["profile_prompt_skip_count"] != float64(2) || body["show_profile_prompt"] != false {
		t.Fatalf("skip count must cap at 2 and hide the prompt: %v", body)
	}
	if user := storedProfileRow(t, session.email); user.EmploymentStatus != "" || user.AgeConsentPersonalization {
		t.Fatalf("a skip must store nothing else: %+v", user)
	}
}

func TestProfileIsolationBetweenUsers(t *testing.T) {
	h := newFlowHarness(t)
	first, second := h.verifiedSession(), h.verifiedSession()
	h.call(http.MethodPut, "/api/profile", `{"age_consent_personalization":true,"employment_status":"retired"}`, first)
	h.call(http.MethodPut, "/api/profile", `{"skipped":true}`, first)

	// A user id in the body is ignored: only the token decides whose row changes.
	other := storedProfileRow(t, first.email)
	h.call(http.MethodPut, "/api/profile", fmt.Sprintf(`{"user_id":%d,"age_consent_personalization":true,"employment_status":"student"}`, other.ID), second)

	if user := storedProfileRow(t, first.email); user.EmploymentStatus != "retired" || user.ProfilePromptSkipCount != 1 {
		t.Fatalf("first user's data changed: %+v", user)
	}
	if user := storedProfileRow(t, second.email); user.EmploymentStatus != "student" || user.ProfilePromptSkipCount != 0 {
		t.Fatalf("second user's data wrong: %+v", user)
	}
	body := decodeMap(t, h.call(http.MethodGet, "/api/profile", "", second))
	if body["email"] != second.email {
		t.Fatalf("profile returned another user: %v", body)
	}
}

func TestAddPhoneLegacyHappyPath(t *testing.T) {
	h := newFlowHarness(t)
	session := h.legacySession()
	national, e164 := uniqueFlowPhone()

	started := h.call(http.MethodPost, "/api/profile/phone", fmt.Sprintf(`{"phone":%q}`, national), session)
	startBody := decodeMap(t, started)
	if started.Code != http.StatusOK || startBody["masked_phone"] != phone.Mask(e164) || startBody["resend_available_in_seconds"] != float64(30) {
		t.Fatalf("start: %d %v", started.Code, startBody)
	}
	if strings.Contains(started.Body.String(), e164) {
		t.Fatalf("start leaked the full phone")
	}
	if sent := h.sender.Sent(); len(sent) != 1 || sent[0].To != e164 {
		t.Fatalf("expected one send to the normalized number: %v", sent)
	}
	if user := storedProfileRow(t, session.email); user.PhoneE164 != "" || user.PhoneVerifiedAt != nil {
		t.Fatalf("number must not be stored before verification: %+v", user)
	}

	wrong := h.call(http.MethodPost, "/api/profile/phone/verify", fmt.Sprintf(`{"phone":%q,"code":"000000"}`, national), session)
	if wrong.Code != http.StatusBadRequest {
		t.Fatalf("a wrong code must be 400, not 401: %d", wrong.Code)
	}
	verified := h.call(http.MethodPost, "/api/profile/phone/verify", fmt.Sprintf(`{"phone":%q,"code":%q}`, national, h.lastCode()), session)
	body := decodeMap(t, verified)
	if verified.Code != http.StatusOK || body["phone_verified"] != true || body["masked_phone"] != phone.Mask(e164) || body["show_profile_prompt"] != true {
		t.Fatalf("verify: %d %v", verified.Code, body)
	}
	if user := storedProfileRow(t, session.email); user.PhoneE164 != e164 || user.PhoneVerifiedAt == nil {
		t.Fatalf("phone should be stored and verified: %+v", user)
	}
}

func TestAddPhoneConflictAndValidation(t *testing.T) {
	h := newFlowHarness(t)
	verifiedUser := h.verifiedSession()
	national, _ := uniqueFlowPhone()
	for _, path := range []string{"/api/profile/phone", "/api/profile/phone/verify"} {
		recorder := h.call(http.MethodPost, path, fmt.Sprintf(`{"phone":%q,"code":"123456"}`, national), verifiedUser)
		if recorder.Code != http.StatusConflict {
			t.Fatalf("%s for a verified account: %d", path, recorder.Code)
		}
	}
	if sent := h.sender.Sent(); len(sent) != 0 {
		t.Fatalf("a 409 must send nothing: %v", sent)
	}

	legacy := h.legacySession()
	for _, bad := range []string{"abc", "+442071838750", ""} {
		if recorder := h.call(http.MethodPost, "/api/profile/phone", fmt.Sprintf(`{"phone":%q}`, bad), legacy); recorder.Code != http.StatusBadRequest {
			t.Fatalf("phone %q: %d", bad, recorder.Code)
		}
	}
	if sent := h.sender.Sent(); len(sent) != 0 {
		t.Fatalf("invalid numbers must send nothing: %v", sent)
	}
}

func TestAddPhoneCodeLockoutAndCrossUser(t *testing.T) {
	h := newFlowHarness(t)
	session, intruder := h.legacySession(), h.legacySession()
	national, _ := uniqueFlowPhone()
	h.call(http.MethodPost, "/api/profile/phone", fmt.Sprintf(`{"phone":%q}`, national), session)
	realCode := h.lastCode()

	// Another user cannot complete this user's challenge with the real code.
	if recorder := h.call(http.MethodPost, "/api/profile/phone/verify", fmt.Sprintf(`{"phone":%q,"code":%q}`, national, realCode), intruder); recorder.Code != http.StatusBadRequest {
		t.Fatalf("cross-user verify: %d", recorder.Code)
	}
	if user := storedProfileRow(t, intruder.email); user.PhoneVerifiedAt != nil {
		t.Fatal("intruder must not gain a verified phone")
	}

	for attempt := 0; attempt < 5; attempt++ {
		h.call(http.MethodPost, "/api/profile/phone/verify", fmt.Sprintf(`{"phone":%q,"code":"000000"}`, national), session)
	}
	if recorder := h.call(http.MethodPost, "/api/profile/phone/verify", fmt.Sprintf(`{"phone":%q,"code":%q}`, national, realCode), session); recorder.Code != http.StatusBadRequest {
		t.Fatalf("a locked code must fail even when correct: %d", recorder.Code)
	}
}

func TestProfileFlowLogsContainNoCodeDOBOrFullPhone(t *testing.T) {
	h := newFlowHarness(t)
	var captured bytes.Buffer
	log.SetOutput(&captured)
	t.Cleanup(func() { log.SetOutput(log.Default().Writer()) })

	legacy := h.legacySession()
	national, e164 := uniqueFlowPhone()
	h.call(http.MethodPost, "/api/profile/phone", fmt.Sprintf(`{"phone":%q}`, national), legacy)
	code := h.lastCode()
	h.call(http.MethodPost, "/api/profile/phone/verify", fmt.Sprintf(`{"phone":%q,"code":"000000"}`, national), legacy)
	h.call(http.MethodPost, "/api/profile/phone/verify", fmt.Sprintf(`{"phone":%q,"code":%q}`, national, code), legacy)
	verified := h.verifiedSession()
	h.call(http.MethodPut, "/api/profile", `{"age_consent_personalization":true,"employment_status":"student"}`, verified)

	logs := captured.String()
	for _, secret := range []string{code, e164, strings.TrimPrefix(e164, "+1"), flowDOB, verified.e164} {
		if strings.Contains(logs, secret) {
			t.Fatalf("logs leaked %q: %s", secret, logs)
		}
	}
	if _, err := db.DB.Exec(`SELECT 1`); err != nil {
		t.Fatalf("db: %v", err)
	}
}
