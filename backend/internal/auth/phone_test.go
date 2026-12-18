package auth

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"regexp"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/phone"
	"github.com/AntVith/FinSight/backend/internal/sms"
	"github.com/AntVith/FinSight/backend/internal/testdb"
	"golang.org/x/crypto/bcrypt"
)

const (
	fakePhone         = "+12125550100"
	fakePhoneNational = "(212) 555-0100"
	fakeAdultDOB      = "1990-04-02"
	fakeFixedCode     = "424242"
)

var emailCounter atomic.Int64

// phoneHarness wires a service to a fake SMS sender and a controllable clock.
type phoneHarness struct {
	service *Service
	sender  *sms.Fake
	now     time.Time
}

func (h *phoneHarness) advance(d time.Duration) { h.now = h.now.Add(d) }

func newPhoneHarness(t *testing.T) *phoneHarness {
	t.Helper()
	testdb.Open(t)
	harness := &phoneHarness{sender: sms.NewFake(), now: time.Now()}
	service := newTestService(t)
	service.SetSMSSender(harness.sender)
	service.clock = func() time.Time { return harness.now }
	service.codeGenerator = func() (string, error) { return fakeFixedCode, nil }
	harness.service = service
	return harness
}

func uniqueEmail(t *testing.T) string {
	t.Helper()
	email := fmt.Sprintf("phone-test-%d-%d@example.test", time.Now().UnixNano(), emailCounter.Add(1))
	t.Cleanup(func() {
		_, _ = db.DB.Exec(`DELETE FROM finsight.users WHERE email = $1`, email)
	})
	return email
}

func validInput(t *testing.T) RegisterInput {
	t.Helper()
	return RegisterInput{
		Email: uniqueEmail(t), Password: fakePassword, FirstName: "Fake", LastName: "Person",
		Phone: fakePhoneNational, DateOfBirth: fakeAdultDOB, TermsAccepted: true,
	}
}

func countUsers(t *testing.T, email string) int {
	t.Helper()
	var total int
	if err := db.DB.QueryRow(`SELECT COUNT(*) FROM finsight.users WHERE email = $1`, email).Scan(&total); err != nil {
		t.Fatalf("count users: %v", err)
	}
	return total
}

func registerAndVerify(t *testing.T, harness *phoneHarness, input RegisterInput) {
	t.Helper()
	pending, err := harness.service.RegisterPending(context.Background(), input)
	if err != nil {
		t.Fatalf("RegisterPending: %v", err)
	}
	if _, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, fakeFixedCode); err != nil {
		t.Fatalf("VerifyPhone: %v", err)
	}
	harness.sender.Reset()
}

func TestRegisterPendingSendsOneCodeAndReturnsNoTokens(t *testing.T) {
	harness := newPhoneHarness(t)
	input := validInput(t)
	pending, err := harness.service.RegisterPending(context.Background(), input)
	if err != nil {
		t.Fatalf("RegisterPending: %v", err)
	}
	if pending.ChallengeToken == "" || pending.FactorType != FactorTypeSMS || pending.MaskedPhone != "***-***-0100" {
		t.Fatalf("unexpected pending result: %+v", pending)
	}
	sent := harness.sender.Sent()
	if len(sent) != 1 || sent[0].To != fakePhone || !strings.Contains(sent[0].Body, fakeFixedCode) {
		t.Fatalf("expected exactly one send to the normalized number, got %+v", sent)
	}
	user, err := repositoryUserByEmail(t, input.Email)
	if err != nil || user == nil {
		t.Fatalf("pending user missing: %v", err)
	}
	if user.PhoneVerifiedAt != nil || user.PhoneE164 != fakePhone {
		t.Fatalf("phone should be stored unverified: %+v", user)
	}
	if user.DateOfBirth == nil || user.DateOfBirth.Format(dateOfBirthLayout) != fakeAdultDOB {
		t.Fatalf("date of birth should be stored as the given date, got %v", user.DateOfBirth)
	}
	if user.TermsAcceptedAt == nil || user.TermsAcceptedVersion == "" {
		t.Fatal("terms acceptance should be recorded")
	}
	var refreshRows int
	if err := db.DB.QueryRow(`SELECT COUNT(*) FROM finsight.refresh_tokens WHERE user_id = $1`, user.ID).Scan(&refreshRows); err != nil || refreshRows != 0 {
		t.Fatalf("no refresh tokens before verification: rows=%d err=%v", refreshRows, err)
	}
}

func TestRegisterPendingStoresConsentFlags(t *testing.T) {
	harness := newPhoneHarness(t)
	input := validInput(t)
	input.AgeConsentPersonalization = true
	input.MarketingConsent = true
	if _, err := harness.service.RegisterPending(context.Background(), input); err != nil {
		t.Fatalf("RegisterPending: %v", err)
	}
	user, _ := repositoryUserByEmail(t, input.Email)
	if !user.AgeConsentPersonalization || !user.MarketingConsent {
		t.Fatalf("consent flags not stored: %+v", user)
	}
}

func TestRegisterPendingValidationCreatesNothing(t *testing.T) {
	harness := newPhoneHarness(t)
	cases := map[string]struct {
		mutate func(*RegisterInput)
		want   error
	}{
		"terms not accepted": {func(i *RegisterInput) { i.TermsAccepted = false }, ErrTermsNotAccepted},
		"blank first name":   {func(i *RegisterInput) { i.FirstName = "  " }, ErrNameRequired},
		"blank last name":    {func(i *RegisterInput) { i.LastName = "" }, ErrNameRequired},
		"short password":     {func(i *RegisterInput) { i.Password = "short" }, ErrPasswordTooShort},
		"bad email":          {func(i *RegisterInput) { i.Email = "nobody" }, ErrInvalidEmail},
		"bad dob":            {func(i *RegisterInput) { i.DateOfBirth = "nope" }, ErrInvalidDateOfBirth},
		"future dob":         {func(i *RegisterInput) { i.DateOfBirth = "2999-01-01" }, ErrInvalidDateOfBirth},
		"bad phone":          {func(i *RegisterInput) { i.Phone = "123" }, phone.ErrInvalid},
		"unsupported region": {func(i *RegisterInput) { i.Phone = "+442071838750" }, phone.ErrUnsupportedRegion},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			input := validInput(t)
			testCase.mutate(&input)
			_, err := harness.service.RegisterPending(context.Background(), input)
			if !errors.Is(err, testCase.want) {
				t.Fatalf("error = %v, want %v", err, testCase.want)
			}
			if countUsers(t, input.Email) != 0 {
				t.Fatal("no user may be created on validation failure")
			}
			if len(harness.sender.Sent()) != 0 {
				t.Fatal("no code may be sent on validation failure")
			}
		})
	}
}

func TestRegisterPendingAgeGateBoundary(t *testing.T) {
	harness := newPhoneHarness(t)
	harness.now = time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)

	dayBefore := validInput(t)
	dayBefore.DateOfBirth = "2008-06-16"
	if _, err := harness.service.RegisterPending(context.Background(), dayBefore); !errors.Is(err, ErrUnderage) {
		t.Fatalf("day before 18th birthday: got %v, want ErrUnderage", err)
	}
	if countUsers(t, dayBefore.Email) != 0 {
		t.Fatal("underage signup must create nothing")
	}

	dayOf := validInput(t)
	dayOf.DateOfBirth = "2008-06-15"
	if _, err := harness.service.RegisterPending(context.Background(), dayOf); err != nil {
		t.Fatalf("day of 18th birthday should be accepted: %v", err)
	}
}

func TestRegisterPendingDuplicateEmailConflicts(t *testing.T) {
	harness := newPhoneHarness(t)
	input := validInput(t)
	if _, err := harness.service.RegisterPending(context.Background(), input); err != nil {
		t.Fatalf("first RegisterPending: %v", err)
	}
	harness.sender.Reset()
	_, err := harness.service.RegisterPending(context.Background(), input)
	if !errors.Is(err, repositoryErrEmailTaken) {
		t.Fatalf("duplicate email: got %v, want ErrEmailTaken", err)
	}
	if len(harness.sender.Sent()) != 0 {
		t.Fatal("duplicate signup must not send a code")
	}
}

func TestRegisterPendingRequiresSender(t *testing.T) {
	service := newTestService(t)
	_, err := service.RegisterPending(context.Background(), RegisterInput{
		Email: "x@example.test", Password: fakePassword, FirstName: "A", LastName: "B",
		Phone: fakePhoneNational, DateOfBirth: fakeAdultDOB, TermsAccepted: true,
	})
	if !errors.Is(err, ErrSMSNotConfigured) {
		t.Fatalf("got %v, want ErrSMSNotConfigured", err)
	}
}

func TestVerifyPhoneIssuesTokensOnceAndMarksVerified(t *testing.T) {
	harness := newPhoneHarness(t)
	input := validInput(t)
	pending, _ := harness.service.RegisterPending(context.Background(), input)

	tokens, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, fakeFixedCode)
	if err != nil {
		t.Fatalf("VerifyPhone: %v", err)
	}
	if tokens.AccessToken == "" || tokens.RefreshToken == "" || tokens.UserID != pending.UserID {
		t.Fatalf("unexpected tokens: %+v", tokens)
	}
	user, _ := repositoryUserByEmail(t, input.Email)
	if user.PhoneVerifiedAt == nil {
		t.Fatal("phone_verified_at should be set")
	}
	if _, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, fakeFixedCode); err == nil {
		t.Fatal("a verified signup challenge must not be reusable")
	}
}

func TestVerifyPhoneRejectsWrongAndMalformedInput(t *testing.T) {
	harness := newPhoneHarness(t)
	pending, _ := harness.service.RegisterPending(context.Background(), validInput(t))

	if _, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, "000000"); !errors.Is(err, ErrInvalidCode) {
		t.Fatalf("wrong code: got %v, want ErrInvalidCode", err)
	}
	for _, token := range []string{"", "garbage", pending.ChallengeToken + "x", "a." + strings.Repeat("0", 64)} {
		if _, err := harness.service.VerifyPhone(context.Background(), token, fakeFixedCode); !errors.Is(err, ErrInvalidChallenge) {
			t.Fatalf("token %q: got %v, want ErrInvalidChallenge", token, err)
		}
	}
}

func TestChallengeTokenExpires(t *testing.T) {
	harness := newPhoneHarness(t)
	pending, _ := harness.service.RegisterPending(context.Background(), validInput(t))
	harness.advance(challengeTTL + time.Second)
	if _, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, fakeFixedCode); !errors.Is(err, ErrInvalidChallenge) {
		t.Fatalf("expired challenge: got %v", err)
	}
}

func TestCodeExpiresAfterTenMinutes(t *testing.T) {
	harness := newPhoneHarness(t)
	pending, _ := harness.service.RegisterPending(context.Background(), validInput(t))
	harness.advance(codeTTL + time.Second)
	if _, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, fakeFixedCode); !errors.Is(err, ErrInvalidCode) {
		t.Fatalf("expired code: got %v, want ErrInvalidCode", err)
	}
}

func TestSixthAttemptFailsEvenWithCorrectCode(t *testing.T) {
	harness := newPhoneHarness(t)
	pending, _ := harness.service.RegisterPending(context.Background(), validInput(t))
	for attempt := 1; attempt <= maxCodeAttempts; attempt++ {
		if _, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, "111111"); !errors.Is(err, ErrInvalidCode) {
			t.Fatalf("attempt %d: got %v", attempt, err)
		}
	}
	if _, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, fakeFixedCode); !errors.Is(err, ErrInvalidCode) {
		t.Fatalf("correct code after lockout must fail, got %v", err)
	}
}

func TestResendCooldownAndInvalidation(t *testing.T) {
	harness := newPhoneHarness(t)
	codes := []string{"111111", "222222"}
	call := 0
	harness.service.codeGenerator = func() (string, error) { code := codes[call]; call++; return code, nil }

	pending, _ := harness.service.RegisterPending(context.Background(), validInput(t))
	harness.advance(10 * time.Second)
	if _, err := harness.service.ResendCode(context.Background(), pending.ChallengeToken); !errors.Is(err, ErrResendTooSoon) {
		t.Fatalf("resend inside cooldown: got %v, want ErrResendTooSoon", err)
	}
	harness.advance(25 * time.Second)
	if _, err := harness.service.ResendCode(context.Background(), pending.ChallengeToken); err != nil {
		t.Fatalf("resend after cooldown: %v", err)
	}
	if len(harness.sender.Sent()) != 2 {
		t.Fatalf("expected 2 sends, got %d", len(harness.sender.Sent()))
	}
	if _, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, "111111"); !errors.Is(err, ErrInvalidCode) {
		t.Fatalf("old code must be invalidated, got %v", err)
	}
	if _, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, "222222"); err != nil {
		t.Fatalf("new code should verify: %v", err)
	}
}

func TestHourlySendLimitPerPhone(t *testing.T) {
	harness := newPhoneHarness(t)
	pending, err := harness.service.RegisterPending(context.Background(), validInput(t))
	if err != nil {
		t.Fatalf("RegisterPending: %v", err)
	}
	for send := 2; send <= maxSendsPerHour; send++ {
		harness.advance(resendCooldown + time.Second)
		if _, err := harness.service.ResendCode(context.Background(), pending.ChallengeToken); err != nil {
			t.Fatalf("send %d: %v", send, err)
		}
	}
	harness.advance(resendCooldown + time.Second)
	if _, err := harness.service.ResendCode(context.Background(), pending.ChallengeToken); !errors.Is(err, ErrTooManyCodes) {
		t.Fatalf("6th send in an hour: got %v, want ErrTooManyCodes", err)
	}
	if len(harness.sender.Sent()) != maxSendsPerHour {
		t.Fatalf("expected %d sends, got %d", maxSendsPerHour, len(harness.sender.Sent()))
	}
}

func TestHourlyLimitCountsAcrossUsersSharingAPhone(t *testing.T) {
	harness := newPhoneHarness(t)
	for index := 0; index < maxSendsPerHour; index++ {
		if _, err := harness.service.RegisterPending(context.Background(), validInput(t)); err != nil {
			t.Fatalf("register %d: %v", index, err)
		}
	}
	if _, err := harness.service.RegisterPending(context.Background(), validInput(t)); !errors.Is(err, ErrTooManyCodes) {
		t.Fatalf("shared phone over the hourly limit: got %v, want ErrTooManyCodes", err)
	}
}

func TestCodeIsStoredHashedNeverPlaintext(t *testing.T) {
	harness := newPhoneHarness(t)
	input := validInput(t)
	if _, err := harness.service.RegisterPending(context.Background(), input); err != nil {
		t.Fatalf("RegisterPending: %v", err)
	}
	var codeHash, salt string
	if err := db.DB.QueryRow(`
		SELECT v.code_hash, v.salt FROM finsight.phone_verifications v
		JOIN finsight.users u ON u.id = v.user_id WHERE u.email = $1`, input.Email).Scan(&codeHash, &salt); err != nil {
		t.Fatalf("load verification: %v", err)
	}
	if strings.Contains(codeHash, fakeFixedCode) || codeHash == fakeFixedCode || salt == "" || len(codeHash) != 64 {
		t.Fatalf("code must be stored as a salted hash, got %q", codeHash)
	}
}

func TestRandomCodeIsSixDigits(t *testing.T) {
	pattern := regexp.MustCompile(`^[0-9]{6}$`)
	for index := 0; index < 200; index++ {
		code, err := randomCode()
		if err != nil || !pattern.MatchString(code) {
			t.Fatalf("bad code %q: %v", code, err)
		}
	}
}

func TestLoginWithoutPhoneReturnsTokensDirectly(t *testing.T) {
	harness := newPhoneHarness(t)
	email := uniqueEmail(t)
	hash, _ := bcrypt.GenerateFromPassword([]byte(fakePassword), bcrypt.MinCost)
	if _, err := db.DB.Exec(`INSERT INTO finsight.users (email, password_hash, email_verified) VALUES ($1, $2, FALSE)`, email, string(hash)); err != nil {
		t.Fatalf("insert legacy user: %v", err)
	}
	result, err := harness.service.LoginWithChallenge(context.Background(), email, fakePassword)
	if err != nil {
		t.Fatalf("LoginWithChallenge: %v", err)
	}
	if result.Tokens == nil || result.Challenge != nil || len(harness.sender.Sent()) != 0 {
		t.Fatalf("legacy login should return tokens and send nothing: %+v", result)
	}
}

func TestLoginDemoAccountSkipsChallengeEvenWithVerifiedPhone(t *testing.T) {
	harness := newPhoneHarness(t)
	input := validInput(t)
	registerAndVerify(t, harness, input)
	harness.service.demoEmail = strings.ToUpper(input.Email)
	result, err := harness.service.LoginWithChallenge(context.Background(), input.Email, fakePassword)
	if err != nil || result.Tokens == nil || result.Challenge != nil {
		t.Fatalf("demo login should return tokens: %+v %v", result, err)
	}
}

func TestLoginVerifiedPhoneReturnsChallengeThenTokens(t *testing.T) {
	harness := newPhoneHarness(t)
	input := validInput(t)
	registerAndVerify(t, harness, input)

	result, err := harness.service.LoginWithChallenge(context.Background(), input.Email, fakePassword)
	if err != nil {
		t.Fatalf("LoginWithChallenge: %v", err)
	}
	if result.Tokens != nil || result.Challenge == nil || result.Challenge.MaskedPhone != "***-***-0100" {
		t.Fatalf("expected challenge only: %+v", result)
	}
	if len(harness.sender.Sent()) != 1 {
		t.Fatalf("expected one login code send, got %d", len(harness.sender.Sent()))
	}
	if _, err := harness.service.VerifyLoginChallenge(context.Background(), result.Challenge.ChallengeToken, "999999"); !errors.Is(err, ErrInvalidCode) {
		t.Fatalf("wrong code: got %v", err)
	}
	tokens, err := harness.service.VerifyLoginChallenge(context.Background(), result.Challenge.ChallengeToken, fakeFixedCode)
	if err != nil || tokens.AccessToken == "" {
		t.Fatalf("VerifyLoginChallenge: %+v %v", tokens, err)
	}
	if _, err := harness.service.VerifyLoginChallenge(context.Background(), result.Challenge.ChallengeToken, fakeFixedCode); !errors.Is(err, ErrInvalidCode) {
		t.Fatalf("login code must be single use, got %v", err)
	}
}

func TestSignupChallengeCannotBeUsedAsLoginChallenge(t *testing.T) {
	harness := newPhoneHarness(t)
	pending, _ := harness.service.RegisterPending(context.Background(), validInput(t))
	if _, err := harness.service.VerifyLoginChallenge(context.Background(), pending.ChallengeToken, fakeFixedCode); !errors.Is(err, ErrInvalidChallenge) {
		t.Fatalf("got %v, want ErrInvalidChallenge", err)
	}
}

func TestLoginBadEmailAndBadPasswordAreIdentical(t *testing.T) {
	harness := newPhoneHarness(t)
	input := validInput(t)
	registerAndVerify(t, harness, input)
	_, unknownErr := harness.service.LoginWithChallenge(context.Background(), "nobody-"+input.Email, fakePassword)
	_, wrongErr := harness.service.LoginWithChallenge(context.Background(), input.Email, "wrong-password-123")
	if !errors.Is(unknownErr, ErrInvalidCredentials) || unknownErr.Error() != wrongErr.Error() || !errors.Is(wrongErr, ErrInvalidCredentials) {
		t.Fatalf("errors differ: %v vs %v", unknownErr, wrongErr)
	}
	if len(harness.sender.Sent()) != 0 {
		t.Fatal("bad credentials must not trigger a code")
	}
}

func TestLoginResumesUnverifiedSignup(t *testing.T) {
	harness := newPhoneHarness(t)
	input := validInput(t)
	if _, err := harness.service.RegisterPending(context.Background(), input); err != nil {
		t.Fatalf("RegisterPending: %v", err)
	}
	harness.advance(time.Minute)
	result, err := harness.service.LoginWithChallenge(context.Background(), input.Email, fakePassword)
	if err != nil || result.Challenge == nil || result.Tokens != nil {
		t.Fatalf("pending account should get a challenge: %+v %v", result, err)
	}
	if _, err := harness.service.VerifyPhone(context.Background(), result.Challenge.ChallengeToken, fakeFixedCode); err != nil {
		t.Fatalf("resumed signup should verify: %v", err)
	}
}

func TestLoginWithinCooldownReturnsChallengeWithoutResend(t *testing.T) {
	harness := newPhoneHarness(t)
	input := validInput(t)
	registerAndVerify(t, harness, input)
	if _, err := harness.service.LoginWithChallenge(context.Background(), input.Email, fakePassword); err != nil {
		t.Fatalf("first login: %v", err)
	}
	harness.advance(5 * time.Second)
	result, err := harness.service.LoginWithChallenge(context.Background(), input.Email, fakePassword)
	if err != nil || result.Challenge == nil || result.Challenge.ResendAvailableInSeconds == 0 {
		t.Fatalf("second login inside cooldown: %+v %v", result, err)
	}
	if len(harness.sender.Sent()) != 1 {
		t.Fatalf("cooldown must suppress a second send, got %d", len(harness.sender.Sent()))
	}
}

func TestSenderFailureSurfacesWithoutLeakingPhone(t *testing.T) {
	harness := newPhoneHarness(t)
	harness.sender.Err = errors.New("provider down")
	_, err := harness.service.RegisterPending(context.Background(), validInput(t))
	if err == nil || strings.Contains(err.Error(), "555") || strings.Contains(err.Error(), fakeFixedCode) {
		t.Fatalf("expected generic delivery error, got %v", err)
	}
}

func TestSensitiveValuesNeverAppearInLogsOrErrors(t *testing.T) {
	harness := newPhoneHarness(t)
	var logBuffer bytes.Buffer
	previousWriter := log.Writer()
	log.SetOutput(&logBuffer)
	t.Cleanup(func() { log.SetOutput(previousWriter) })

	input := validInput(t)
	var collected []string
	pending, err := harness.service.RegisterPending(context.Background(), input)
	if err != nil {
		t.Fatalf("RegisterPending: %v", err)
	}
	_, wrongErr := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, "000001")
	collected = append(collected, fmt.Sprint(wrongErr))
	harness.advance(time.Minute)
	_, resendErr := harness.service.ResendCode(context.Background(), pending.ChallengeToken)
	collected = append(collected, fmt.Sprint(resendErr))
	_, loginErr := harness.service.LoginWithChallenge(context.Background(), input.Email, "wrong-password-123")
	collected = append(collected, fmt.Sprint(loginErr))
	harness.sender.Err = errors.New("provider down")
	harness.advance(time.Minute)
	_, sendErr := harness.service.ResendCode(context.Background(), pending.ChallengeToken)
	collected = append(collected, fmt.Sprint(sendErr))

	combined := logBuffer.String() + strings.Join(collected, "\n")
	for _, secret := range []string{fakeAdultDOB, fakeFixedCode, fakePhone, "2125550100", fakePhoneNational, fakePassword} {
		if strings.Contains(combined, secret) {
			t.Fatalf("sensitive value %q leaked into logs or errors", secret)
		}
	}
}

func TestAccessTokenCarriesNoDOBOrPhone(t *testing.T) {
	harness := newPhoneHarness(t)
	pending, _ := harness.service.RegisterPending(context.Background(), validInput(t))
	tokens, err := harness.service.VerifyPhone(context.Background(), pending.ChallengeToken, fakeFixedCode)
	if err != nil {
		t.Fatalf("VerifyPhone: %v", err)
	}
	segments := strings.Split(tokens.AccessToken, ".")
	if len(segments) != 3 {
		t.Fatalf("expected a JWT, got %d segments", len(segments))
	}
	claims, err := base64.RawURLEncoding.DecodeString(segments[1])
	if err != nil {
		t.Fatalf("decode claims: %v", err)
	}
	var decoded map[string]any
	if err := json.Unmarshal(claims, &decoded); err != nil {
		t.Fatalf("unmarshal claims: %v", err)
	}
	for key := range decoded {
		switch key {
		case "sub", "iat", "nbf", "exp":
		default:
			t.Fatalf("unexpected claim %q in access token", key)
		}
	}
	for _, secret := range []string{fakeAdultDOB, "2125550100", fakePhone} {
		if strings.Contains(string(claims), secret) {
			t.Fatalf("claims contain %q", secret)
		}
	}
}

func TestSendCodeAndCheckCodeSurfaceStoreFailures(t *testing.T) {
	service := newTestService(t)
	service.SetSMSSender(sms.NewFake())
	mock := useMockDB(t)
	boom := errors.New("boom")
	mock.ExpectQuery(`FROM finsight\.phone_verifications`).WillReturnError(boom)
	if err := service.sendCode(context.Background(), 1, fakePhone, purposeLogin); !errors.Is(err, boom) {
		t.Fatalf("sendCode: got %v", err)
	}
	mock.ExpectQuery(`FROM finsight\.phone_verifications`).WillReturnError(boom)
	if err := service.checkCode(context.Background(), 1, fakePhone, purposeLogin, "123456"); !errors.Is(err, boom) {
		t.Fatalf("checkCode: got %v", err)
	}
}

var repositoryErrEmailTaken = repository.ErrEmailTaken

func repositoryUserByEmail(t *testing.T, email string) (*repository.User, error) {
	t.Helper()
	return repository.GetUserDetailsByEmail(context.Background(), email)
}
