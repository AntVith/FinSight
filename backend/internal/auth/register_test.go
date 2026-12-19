package auth

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/lib/pq"

	"github.com/AntVith/FinSight/backend/db/repository"
)

const (
	fakeRegisterPhone    = "+12125550100"
	fakeRegisterPhoneRaw = "(212) 555-0100"
	fakeAdultDOB         = "1990-04-02"
	insertUserQuery      = `INSERT INTO finsight\.users`
	insertRefreshQuery   = `INSERT INTO finsight\.refresh_tokens`
)

var fixedRegisterNow = time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)

func registerService(t *testing.T) *Service {
	t.Helper()
	service := newTestService(t)
	service.clock = func() time.Time { return fixedRegisterNow }
	return service
}

func validRegisterInput() RegisterInput {
	return RegisterInput{
		Email: fakeEmail, Password: fakePassword, FirstName: "Fake", LastName: "Person",
		Phone: fakeRegisterPhoneRaw, DateOfBirth: fakeAdultDOB, TermsAccepted: true,
	}
}

func expectRegisterSuccess(mock sqlmock.Sqlmock, userID int) {
	mock.ExpectQuery(insertUserQuery).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(userID))
	mock.ExpectExec(insertRefreshQuery).WillReturnResult(sqlmock.NewResult(1, 1))
}

func TestRegisterAccountStoresProfileAndIssuesTokens(t *testing.T) {
	service := registerService(t)
	mock := useMockDB(t)
	dob := time.Date(1990, 4, 2, 0, 0, 0, 0, time.UTC)
	mock.ExpectQuery(insertUserQuery).
		WithArgs(fakeEmail, sqlmock.AnyArg(), "Fake", "Person", fakeRegisterPhone, dob, true, true, "v1-sandbox", fixedRegisterNow).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(31))
	mock.ExpectExec(insertRefreshQuery).WillReturnResult(sqlmock.NewResult(1, 1))

	input := validRegisterInput()
	input.AgeConsentPersonalization = true
	input.MarketingConsent = true
	tokens, err := service.RegisterAccount(context.Background(), input)
	if err != nil {
		t.Fatalf("RegisterAccount: %v", err)
	}
	if tokens.UserID != 31 || tokens.AccessToken == "" || tokens.RefreshToken == "" || tokens.ExpiresIn != 60 {
		t.Fatalf("unexpected tokens: %+v", tokens)
	}
}

func TestRegisterAccountPhoneIsOptional(t *testing.T) {
	service := registerService(t)
	mock := useMockDB(t)
	mock.ExpectQuery(insertUserQuery).
		WithArgs(fakeEmail, sqlmock.AnyArg(), "Fake", "Person", "", sqlmock.AnyArg(), false, false, "v1-sandbox", fixedRegisterNow).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(32))
	mock.ExpectExec(insertRefreshQuery).WillReturnResult(sqlmock.NewResult(1, 1))

	input := validRegisterInput()
	input.Phone = "   "
	if _, err := service.RegisterAccount(context.Background(), input); err != nil {
		t.Fatalf("RegisterAccount without phone: %v", err)
	}
}

func TestRegisterAccountValidationStoresNothing(t *testing.T) {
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
		"underage":           {func(i *RegisterInput) { i.DateOfBirth = "2015-01-01" }, ErrUnderage},
		"bad phone":          {func(i *RegisterInput) { i.Phone = "123" }, ErrInvalidPhone},
		"unsupported region": {func(i *RegisterInput) { i.Phone = "+442071838750" }, ErrInvalidPhone},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			service := registerService(t)
			useMockDB(t) // any query would fail the test: no expectations are set
			input := validRegisterInput()
			testCase.mutate(&input)
			if _, err := service.RegisterAccount(context.Background(), input); !errors.Is(err, testCase.want) {
				t.Fatalf("error = %v, want %v", err, testCase.want)
			}
		})
	}
}

func TestRegisterAccountAgeGateBoundary(t *testing.T) {
	cases := []struct {
		name string
		dob  string
		want error
	}{
		{"day before 18th birthday", "2008-06-16", ErrUnderage},
		{"day of 18th birthday", "2008-06-15", nil},
		{"day after 18th birthday", "2008-06-14", nil},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			service := registerService(t)
			mock := useMockDB(t)
			if testCase.want == nil {
				expectRegisterSuccess(mock, 40)
			}
			input := validRegisterInput()
			input.DateOfBirth = testCase.dob
			_, err := service.RegisterAccount(context.Background(), input)
			if !errors.Is(err, testCase.want) {
				t.Fatalf("error = %v, want %v", err, testCase.want)
			}
		})
	}
}

func TestRegisterAccountDuplicateEmailConflicts(t *testing.T) {
	service := registerService(t)
	mock := useMockDB(t)
	mock.ExpectQuery(insertUserQuery).WillReturnError(&pq.Error{Code: "23505"})
	if _, err := service.RegisterAccount(context.Background(), validRegisterInput()); !errors.Is(err, repository.ErrEmailTaken) {
		t.Fatalf("error = %v, want ErrEmailTaken", err)
	}
}

func TestRegisterAccountSurfacesStoreFailures(t *testing.T) {
	service := registerService(t)
	mock := useMockDB(t)
	boom := errors.New("db down")
	mock.ExpectQuery(insertUserQuery).WillReturnError(boom)
	if _, err := service.RegisterAccount(context.Background(), validRegisterInput()); !errors.Is(err, boom) {
		t.Fatalf("insert failure: %v", err)
	}
	mock.ExpectQuery(insertUserQuery).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(5))
	mock.ExpectExec(insertRefreshQuery).WillReturnError(boom)
	if _, err := service.RegisterAccount(context.Background(), validRegisterInput()); !errors.Is(err, boom) {
		t.Fatalf("refresh token failure: %v", err)
	}
}

func TestRegisterAccountUsesRealClockByDefault(t *testing.T) {
	service := newTestService(t)
	if got := service.currentTime(); time.Since(got) > time.Minute || time.Until(got) > time.Minute {
		t.Fatalf("expected the system clock, got %v", got)
	}
}

func TestSensitiveValuesNeverAppearInLogsOrErrors(t *testing.T) {
	var logBuffer bytes.Buffer
	previousWriter := log.Writer()
	log.SetOutput(&logBuffer)
	t.Cleanup(func() { log.SetOutput(previousWriter) })

	service := registerService(t)
	mock := useMockDB(t)
	expectRegisterSuccess(mock, 50)
	var collected []string
	if _, err := service.RegisterAccount(context.Background(), validRegisterInput()); err != nil {
		t.Fatalf("RegisterAccount: %v", err)
	}
	failures := []func(*RegisterInput){
		func(i *RegisterInput) { i.Phone = "123" },
		func(i *RegisterInput) { i.DateOfBirth = "2015-01-01" },
		func(i *RegisterInput) { i.DateOfBirth = "garbage" },
		func(i *RegisterInput) { i.Password = "short" },
	}
	for _, mutate := range failures {
		input := validRegisterInput()
		mutate(&input)
		_, err := service.RegisterAccount(context.Background(), input)
		collected = append(collected, fmt.Sprint(err))
	}
	mock.ExpectQuery(insertUserQuery).WillReturnError(errors.New("db down"))
	_, err := service.RegisterAccount(context.Background(), validRegisterInput())
	collected = append(collected, fmt.Sprint(err))

	combined := logBuffer.String() + strings.Join(collected, "\n")
	for _, secret := range []string{fakeAdultDOB, fakeRegisterPhone, "2125550100", fakeRegisterPhoneRaw, fakePassword} {
		if strings.Contains(combined, secret) {
			t.Fatalf("sensitive value %q leaked into logs or errors", secret)
		}
	}
}

func TestAccessTokenCarriesNoDOBOrPhone(t *testing.T) {
	service := registerService(t)
	mock := useMockDB(t)
	expectRegisterSuccess(mock, 51)
	tokens, err := service.RegisterAccount(context.Background(), validRegisterInput())
	if err != nil {
		t.Fatalf("RegisterAccount: %v", err)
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
	for _, secret := range []string{fakeAdultDOB, "2125550100", fakeRegisterPhone} {
		if strings.Contains(string(claims), secret) {
			t.Fatalf("claims contain %q", secret)
		}
	}
}
