package api

import (
	"context"
	"fmt"
	"net/http"
	"sync/atomic"
	"testing"
	"time"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/testdb"
)

// These tests run the real router against TEST_DATABASE_URL and skip without it.

var dbFlowCounter atomic.Int64

type dbSession struct {
	email   string
	headers map[string]string
}

func registerThroughAPI(t *testing.T, router http.Handler, phoneNumber string) (dbSession, int) {
	t.Helper()
	email := fmt.Sprintf("signup-%d-%d@example.test", time.Now().UnixNano(), dbFlowCounter.Add(1))
	t.Cleanup(func() { _, _ = db.DB.Exec(`DELETE FROM finsight.users WHERE email = $1`, email) })
	overrides := map[string]any{"email": email, "phone": phoneNumber}
	if phoneNumber == "" {
		overrides["phone"] = nil
	}
	recorder := send(router, http.MethodPost, "/api/auth/register", signupBody(overrides), uniqueTestIP(), nil)
	if recorder.Code != http.StatusCreated {
		t.Fatalf("register: %d %s", recorder.Code, recorder.Body.String())
	}
	body := decodeMap(t, recorder)
	token, _ := body["access_token"].(string)
	return dbSession{email: email, headers: map[string]string{"Authorization": "Bearer " + token}}, int(body["user"].(map[string]any)["id"].(float64))
}

func storedUser(t *testing.T, userID int) *repository.User {
	t.Helper()
	user, err := repository.GetUserDetailsByID(context.Background(), userID)
	if err != nil || user == nil {
		t.Fatalf("load user %d: %v", userID, err)
	}
	return user
}

func TestSignupStoresProfileFieldsAndAllowsSharedPhones(t *testing.T) {
	testdb.Open(t)
	t.Setenv("REGISTRATION_ENABLED", "true")
	router := newTestRouter(t)

	_, firstID := registerThroughAPI(t, router, signupPhoneRaw)
	_, secondID := registerThroughAPI(t, router, signupPhoneRaw)
	_, noPhoneID := registerThroughAPI(t, router, "")
	first := storedUser(t, firstID)
	if first.PhoneE164 != signupPhone || first.DateOfBirth == nil || first.DateOfBirth.Format("2006-01-02") != signupDOB ||
		first.TermsAcceptedAt == nil || first.TermsAcceptedVersion == "" || first.AgeConsentPersonalization || first.MarketingConsent {
		t.Fatalf("unexpected stored signup: %+v", first)
	}
	if storedUser(t, secondID).PhoneE164 != signupPhone {
		t.Fatal("a second account must be able to share the phone")
	}
	if storedUser(t, noPhoneID).PhoneE164 != "" {
		t.Fatal("an omitted phone must stay empty")
	}
}

func TestSignupDuplicateEmailConflictsAndLoginWorks(t *testing.T) {
	testdb.Open(t)
	t.Setenv("REGISTRATION_ENABLED", "true")
	router := newTestRouter(t)
	session, _ := registerThroughAPI(t, router, signupPhoneRaw)

	duplicate := send(router, http.MethodPost, "/api/auth/register", signupBody(map[string]any{"email": session.email}), uniqueTestIP(), nil)
	if duplicate.Code != http.StatusConflict {
		t.Fatalf("expected 409, got %d %s", duplicate.Code, duplicate.Body.String())
	}
	login := send(router, http.MethodPost, "/api/auth/login", fmt.Sprintf(`{"email":%q,"password":%q}`, session.email, fakePassword), uniqueTestIP(), nil)
	body := decodeMap(t, login)
	if login.Code != http.StatusOK || body["access_token"] == nil || body["status"] != nil {
		t.Fatalf("password-only login: %d %v", login.Code, body)
	}
	wrong := send(router, http.MethodPost, "/api/auth/login", fmt.Sprintf(`{"email":%q,"password":"wrong-password-123"}`, session.email), uniqueTestIP(), nil)
	unknown := send(router, http.MethodPost, "/api/auth/login", `{"email":"nobody@example.test","password":"wrong-password-123"}`, uniqueTestIP(), nil)
	if wrong.Code != http.StatusUnauthorized || wrong.Body.String() != unknown.Body.String() {
		t.Fatalf("failures must be identical 401s: %d %s vs %d %s", wrong.Code, wrong.Body.String(), unknown.Code, unknown.Body.String())
	}
}

func TestProfileFlowAgainstTheDatabase(t *testing.T) {
	testdb.Open(t)
	t.Setenv("REGISTRATION_ENABLED", "true")
	router := newTestRouter(t)
	first, firstID := registerThroughAPI(t, router, signupPhoneRaw)
	second, secondID := registerThroughAPI(t, router, "")
	call := func(session dbSession, method, body string) map[string]any {
		return decodeMap(t, send(router, method, "/api/profile", body, uniqueTestIP(), session.headers))
	}

	denied := send(router, http.MethodPut, "/api/profile", `{"employment_status":"student"}`, uniqueTestIP(), first.headers)
	if denied.Code != http.StatusBadRequest || storedUser(t, firstID).EmploymentStatus != "" {
		t.Fatalf("answers without consent must be rejected and store nothing: %d", denied.Code)
	}
	invalid := send(router, http.MethodPut, "/api/profile", `{"age_consent_personalization":true,"employment_status":"student","income_range":"a_lot"}`, uniqueTestIP(), first.headers)
	if user := storedUser(t, firstID); invalid.Code != http.StatusBadRequest || user.EmploymentStatus != "" || user.AgeConsentPersonalization {
		t.Fatalf("an invalid value must fail the whole request: %d %+v", invalid.Code, user)
	}

	saved := call(first, http.MethodPut, `{"age_consent_personalization":true,"employment_status":"retired","financial_goals":["invest"]}`)
	if saved["employment_status"] != "retired" || saved["phone"] != signupPhone || saved["show_profile_prompt"] != false {
		t.Fatalf("save: %v", saved)
	}
	for attempt := 0; attempt < 3; attempt++ {
		call(second, http.MethodPut, `{"skipped":true}`)
	}
	if skips := storedUser(t, secondID).ProfilePromptSkipCount; skips != 2 {
		t.Fatalf("skip count must cap at 2, got %d", skips)
	}
	details := call(first, http.MethodPut, `{"first_name":" Grace ","last_name":"Hopper","phone":"212-555-0188","marketing_consent":true}`)
	if user := storedUser(t, firstID); details["first_name"] != "Grace" || user.FirstName != "Grace" || user.LastName != "Hopper" ||
		user.PhoneE164 != "+12125550188" || !user.MarketingConsent || user.EmploymentStatus != "retired" {
		t.Fatalf("account details round trip: %v %+v", details, user)
	}
	call(first, http.MethodPut, `{"phone":""}`)
	if storedUser(t, firstID).PhoneE164 != "" {
		t.Fatal("an empty phone must clear the stored number")
	}
	withdrawn := call(first, http.MethodPut, `{"age_consent_personalization":false}`)
	if user := storedUser(t, firstID); withdrawn["employment_status"] != nil || user.EmploymentStatus != "" || len(user.FinancialGoals) != 0 {
		t.Fatalf("withdrawing consent must clear answers: %v %+v", withdrawn, user)
	}
	// The second user's data and the first user's answers stay separate.
	if user := storedUser(t, firstID); user.EmploymentStatus != "" || user.FirstName != "Grace" || user.ProfilePromptSkipCount != 0 {
		t.Fatalf("first user changed by the second user's calls: %+v", user)
	}
	if body := call(second, http.MethodGet, ""); body["email"] != second.email || body["phone"] != nil {
		t.Fatalf("second user's profile: %v", body)
	}
}
