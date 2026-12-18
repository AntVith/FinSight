package auth

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/lib/pq"
	"golang.org/x/crypto/bcrypt"

	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/phone"
	"github.com/AntVith/FinSight/backend/internal/sms"
)

// These tests drive the same flows as phone_test.go against sqlmock so they run in CI
// without a database.

var detailColumns = []string{
	"id", "email", "password_hash", "first_name", "last_name", "email_verified", "created_at", "updated_at",
	"phone_e164", "phone_verified_at", "date_of_birth", "age_consent_personalization", "marketing_consent",
	"terms_accepted_version", "terms_accepted_at", "employment_status", "income_range", "referral_source",
	"financial_goals", "profile_prompt_skip_count",
}

var verificationColumns = []string{
	"id", "user_id", "purpose", "phone_e164", "code_hash", "salt", "expires_at", "attempts", "created_at", "consumed_at",
}

const (
	userByIDQuery    = `FROM finsight\.users\s+WHERE id`
	userByEmailQuery = `FROM finsight\.users\s+WHERE email`
	activeCodeQuery  = `FROM finsight\.phone_verifications\s+WHERE user_id`
	countSendsQuery  = `SELECT COUNT\(\*\)\s+FROM finsight\.phone_verifications`
	invalidateQuery  = `SET consumed_at = \$3`
	insertCodeQuery  = `INSERT INTO finsight\.phone_verifications`
	consumeQuery     = `SET consumed_at = \$2`
	attemptsQuery    = `SET attempts = attempts \+ 1`
	refreshInsert    = `INSERT INTO finsight\.refresh_tokens`
)

func detailsRow(t *testing.T, id int, phoneE164 string, verified bool, password string) *sqlmock.Rows {
	t.Helper()
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.MinCost)
	if err != nil {
		t.Fatalf("hash: %v", err)
	}
	var verifiedAt any
	if verified {
		verifiedAt = time.Now()
	}
	now := time.Now()
	return sqlmock.NewRows(detailColumns).AddRow(
		id, fakeEmail, string(hash), "Fake", "Person", false, now, now,
		phoneE164, verifiedAt, nil, false, false, "", nil, "", "", "", pq.StringArray{}, 0,
	)
}

// codeRow builds an active verification row whose hash matches code for the service.
func codeRow(service *Service, userID int, purpose, code string, attempts int, created time.Time) *sqlmock.Rows {
	const salt = "fixed-test-salt"
	return sqlmock.NewRows(verificationColumns).AddRow(
		7, userID, purpose, fakePhone, service.hashCode(userID, purpose, salt, code), salt,
		created.Add(codeTTL), attempts, created, nil,
	)
}

func mockedService(t *testing.T, now time.Time) (*Service, *sms.Fake) {
	t.Helper()
	service := newTestService(t)
	sender := sms.NewFake()
	service.SetSMSSender(sender)
	service.clock = func() time.Time { return now }
	service.codeGenerator = func() (string, error) { return "135790", nil }
	return service, sender
}

func expectSend(mock sqlmock.Sqlmock, userID int) {
	mock.ExpectQuery(activeCodeQuery).WillReturnRows(sqlmock.NewRows(verificationColumns))
	mock.ExpectQuery(countSendsQuery).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(0))
	mock.ExpectExec(invalidateQuery).WillReturnResult(sqlmock.NewResult(0, 0))
	mock.ExpectQuery(insertCodeQuery).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(7))
}

func expectTokens(mock sqlmock.Sqlmock) {
	mock.ExpectExec(refreshInsert).WillReturnResult(sqlmock.NewResult(1, 1))
}

func mockInput() RegisterInput {
	return RegisterInput{
		Email: fakeEmail, Password: fakePassword, FirstName: " Fake ", LastName: "Person",
		Phone: fakePhoneNational, DateOfBirth: fakeAdultDOB, TermsAccepted: true,
	}
}

func TestMockRegisterPendingHappyPath(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	service, sender := mockedService(t, now)
	mock := useMockDB(t)
	mock.ExpectQuery(`INSERT INTO finsight\.users`).
		WithArgs(fakeEmail, sqlmock.AnyArg(), "Fake", "Person", fakePhone,
			time.Date(1990, 4, 2, 0, 0, 0, 0, time.UTC), true, false, termsVersion, now).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(21))
	expectSend(mock, 21)

	input := mockInput()
	input.AgeConsentPersonalization = true
	pending, err := service.RegisterPending(context.Background(), input)
	if err != nil {
		t.Fatalf("RegisterPending: %v", err)
	}
	if pending.UserID != 21 || pending.MaskedPhone != "***-***-0100" || pending.ChallengeToken == "" {
		t.Fatalf("unexpected result: %+v", pending)
	}
	if sent := sender.Sent(); len(sent) != 1 || sent[0].To != fakePhone {
		t.Fatalf("expected one send, got %+v", sent)
	}
}

func TestMockRegisterPendingFailures(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	boom := errors.New("boom")
	cases := map[string]struct {
		mutate func(*RegisterInput)
		want   error
	}{
		"terms":        {func(i *RegisterInput) { i.TermsAccepted = false }, ErrTermsNotAccepted},
		"first name":   {func(i *RegisterInput) { i.FirstName = " " }, ErrNameRequired},
		"last name":    {func(i *RegisterInput) { i.LastName = "" }, ErrNameRequired},
		"email":        {func(i *RegisterInput) { i.Email = "nobody" }, ErrInvalidEmail},
		"password":     {func(i *RegisterInput) { i.Password = "short" }, ErrPasswordTooShort},
		"dob format":   {func(i *RegisterInput) { i.DateOfBirth = "x" }, ErrInvalidDateOfBirth},
		"dob future":   {func(i *RegisterInput) { i.DateOfBirth = "2999-01-01" }, ErrInvalidDateOfBirth},
		"day before":   {func(i *RegisterInput) { i.DateOfBirth = "2008-06-16" }, ErrUnderage},
		"phone":        {func(i *RegisterInput) { i.Phone = "123" }, phone.ErrInvalid},
		"phone region": {func(i *RegisterInput) { i.Phone = "+442071838750" }, phone.ErrUnsupportedRegion},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			service, sender := mockedService(t, now)
			useMockDB(t) // no expectations: any query would fail the test
			input := mockInput()
			testCase.mutate(&input)
			if _, err := service.RegisterPending(context.Background(), input); !errors.Is(err, testCase.want) {
				t.Fatalf("got %v, want %v", err, testCase.want)
			}
			if len(sender.Sent()) != 0 {
				t.Fatal("nothing may be sent")
			}
		})
	}

	t.Run("day of 18th birthday is accepted", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(3))
		expectSend(mock, 3)
		input := mockInput()
		input.DateOfBirth = "2008-06-15"
		if _, err := service.RegisterPending(context.Background(), input); err != nil {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("duplicate email", func(t *testing.T) {
		service, sender := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(&pq.Error{Code: "23505"})
		if _, err := service.RegisterPending(context.Background(), mockInput()); !errors.Is(err, repository.ErrEmailTaken) {
			t.Fatalf("got %v", err)
		}
		if len(sender.Sent()) != 0 {
			t.Fatal("no send on conflict")
		}
	})
	t.Run("no sender", func(t *testing.T) {
		service, _ := mockedService(t, now)
		service.sender = nil
		useMockDB(t)
		if _, err := service.RegisterPending(context.Background(), mockInput()); !errors.Is(err, ErrSMSNotConfigured) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("password cannot be hashed", func(t *testing.T) {
		service, _ := mockedService(t, now)
		service.bcryptCost = bcrypt.MaxCost + 1
		useMockDB(t)
		if _, err := service.RegisterPending(context.Background(), mockInput()); err == nil {
			t.Fatal("expected hashing error")
		}
	})
	t.Run("sender fails", func(t *testing.T) {
		service, sender := mockedService(t, now)
		sender.Err = boom
		mock := useMockDB(t)
		mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(3))
		expectSend(mock, 3)
		if _, err := service.RegisterPending(context.Background(), mockInput()); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
}

func TestMockSendCodeLimitsAndStoreFailures(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	boom := errors.New("boom")
	t.Run("cooldown", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 1, purposeLogin, "111111", 0, now.Add(-10*time.Second)))
		if err := service.sendCode(context.Background(), 1, fakePhone, purposeLogin); !errors.Is(err, ErrResendTooSoon) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("hourly limit", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 1, purposeLogin, "111111", 0, now.Add(-time.Minute)))
		mock.ExpectQuery(countSendsQuery).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(maxSendsPerHour))
		if err := service.sendCode(context.Background(), 1, fakePhone, purposeLogin); !errors.Is(err, ErrTooManyCodes) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("count fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(sqlmock.NewRows(verificationColumns))
		mock.ExpectQuery(countSendsQuery).WillReturnError(boom)
		if err := service.sendCode(context.Background(), 1, fakePhone, purposeLogin); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("lookup fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnError(boom)
		if err := service.sendCode(context.Background(), 1, fakePhone, purposeLogin); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("invalidate fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(sqlmock.NewRows(verificationColumns))
		mock.ExpectQuery(countSendsQuery).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(0))
		mock.ExpectExec(invalidateQuery).WillReturnError(boom)
		if err := service.sendCode(context.Background(), 1, fakePhone, purposeLogin); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("insert fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(sqlmock.NewRows(verificationColumns))
		mock.ExpectQuery(countSendsQuery).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(0))
		mock.ExpectExec(invalidateQuery).WillReturnResult(sqlmock.NewResult(0, 0))
		mock.ExpectQuery(insertCodeQuery).WillReturnError(boom)
		if err := service.sendCode(context.Background(), 1, fakePhone, purposeLogin); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("generator fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		service.codeGenerator = func() (string, error) { return "", boom }
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(sqlmock.NewRows(verificationColumns))
		mock.ExpectQuery(countSendsQuery).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(0))
		if err := service.sendCode(context.Background(), 1, fakePhone, purposeLogin); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("no sender", func(t *testing.T) {
		service, _ := mockedService(t, now)
		service.sender = nil
		useMockDB(t)
		if err := service.sendCode(context.Background(), 1, fakePhone, purposeLogin); !errors.Is(err, ErrSMSNotConfigured) {
			t.Fatalf("got %v", err)
		}
	})
}

func TestMockCheckCode(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	boom := errors.New("boom")
	t.Run("no active code", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(sqlmock.NewRows(verificationColumns))
		if err := service.checkCode(context.Background(), 1, fakePhone, purposeLogin, "123456"); !errors.Is(err, ErrInvalidCode) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("locked after five attempts even when correct", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 1, purposeLogin, "123456", maxCodeAttempts, now))
		if err := service.checkCode(context.Background(), 1, fakePhone, purposeLogin, "123456"); !errors.Is(err, ErrInvalidCode) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("wrong code counts an attempt", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 1, purposeLogin, "123456", 0, now))
		mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
		if err := service.checkCode(context.Background(), 1, fakePhone, purposeLogin, "000000"); !errors.Is(err, ErrInvalidCode) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("database refuses the attempt when a concurrent guess spent the cap", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		// The read still shows room, but the conditional update matches no row, so even the correct code fails.
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 1, purposeLogin, "123456", maxCodeAttempts-1, now))
		mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}))
		if err := service.checkCode(context.Background(), 1, fakePhone, purposeLogin, "123456"); !errors.Is(err, ErrInvalidCode) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("attempt bookkeeping fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 1, purposeLogin, "123456", 0, now))
		mock.ExpectQuery(attemptsQuery).WillReturnError(boom)
		if err := service.checkCode(context.Background(), 1, fakePhone, purposeLogin, "000000"); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("correct code is consumed", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 1, purposeLogin, "123456", 4, now))
		mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(5))
		mock.ExpectExec(consumeQuery).WillReturnResult(sqlmock.NewResult(0, 1))
		if err := service.checkCode(context.Background(), 1, fakePhone, purposeLogin, " 123456 "); err != nil {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("lost the race to consume", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 1, purposeLogin, "123456", 0, now))
		mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
		mock.ExpectExec(consumeQuery).WillReturnResult(sqlmock.NewResult(0, 0))
		if err := service.checkCode(context.Background(), 1, fakePhone, purposeLogin, "123456"); !errors.Is(err, ErrInvalidCode) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("consume fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 1, purposeLogin, "123456", 0, now))
		mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
		mock.ExpectExec(consumeQuery).WillReturnError(boom)
		if err := service.checkCode(context.Background(), 1, fakePhone, purposeLogin, "123456"); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("lookup fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(activeCodeQuery).WillReturnError(boom)
		if err := service.checkCode(context.Background(), 1, fakePhone, purposeLogin, "123456"); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
}

func TestMockVerifyPhoneAndResend(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	service, _ := mockedService(t, now)
	token := service.signChallenge(9, purposeSignup, now.Add(time.Minute))

	t.Run("verify issues tokens and marks phone", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 9, fakePhone, false, fakePassword))
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 9, purposeSignup, "123456", 0, now))
		mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
		mock.ExpectExec(consumeQuery).WillReturnResult(sqlmock.NewResult(0, 1))
		mock.ExpectExec(`SET phone_verified_at`).WillReturnResult(sqlmock.NewResult(0, 1))
		expectTokens(mock)
		tokens, err := service.VerifyPhone(context.Background(), token, "123456")
		if err != nil || tokens.UserID != 9 || tokens.RefreshToken == "" {
			t.Fatalf("got %+v %v", tokens, err)
		}
	})
	t.Run("already verified account", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 9, fakePhone, true, fakePassword))
		if _, err := service.VerifyPhone(context.Background(), token, "123456"); !errors.Is(err, ErrInvalidChallenge) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("mark verified fails", func(t *testing.T) {
		boom := errors.New("boom")
		mock := useMockDB(t)
		mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 9, fakePhone, false, fakePassword))
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 9, purposeSignup, "123456", 0, now))
		mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
		mock.ExpectExec(consumeQuery).WillReturnResult(sqlmock.NewResult(0, 1))
		mock.ExpectExec(`SET phone_verified_at`).WillReturnError(boom)
		if _, err := service.VerifyPhone(context.Background(), token, "123456"); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("wrong purpose", func(t *testing.T) {
		useMockDB(t)
		loginToken := service.signChallenge(9, purposeLogin, now.Add(time.Minute))
		if _, err := service.VerifyPhone(context.Background(), loginToken, "123456"); !errors.Is(err, ErrInvalidChallenge) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("missing user or phone", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(userByIDQuery).WillReturnRows(sqlmock.NewRows(detailColumns))
		if _, err := service.VerifyPhone(context.Background(), token, "123456"); !errors.Is(err, ErrInvalidChallenge) {
			t.Fatalf("missing user: got %v", err)
		}
		mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 9, "", false, fakePassword))
		if _, err := service.VerifyPhone(context.Background(), token, "123456"); !errors.Is(err, ErrInvalidChallenge) {
			t.Fatalf("missing phone: got %v", err)
		}
	})
	t.Run("user lookup fails", func(t *testing.T) {
		boom := errors.New("boom")
		mock := useMockDB(t)
		mock.ExpectQuery(userByIDQuery).WillReturnError(boom)
		if _, err := service.VerifyPhone(context.Background(), token, "123456"); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("resend sends a new code", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 9, fakePhone, false, fakePassword))
		expectSend(mock, 9)
		pending, err := service.ResendCode(context.Background(), token)
		if err != nil || pending.ResendAvailableInSeconds != 30 {
			t.Fatalf("got %+v %v", pending, err)
		}
	})
	t.Run("resend for verified signup is refused", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 9, fakePhone, true, fakePassword))
		if _, err := service.ResendCode(context.Background(), token); !errors.Is(err, ErrInvalidChallenge) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("resend with bad token", func(t *testing.T) {
		useMockDB(t)
		if _, err := service.ResendCode(context.Background(), "nope"); !errors.Is(err, ErrInvalidChallenge) {
			t.Fatalf("got %v", err)
		}
	})
}

func TestMockChallengeTokenRejections(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	service, _ := mockedService(t, now)
	good := service.signChallenge(9, purposeLogin, now.Add(time.Minute))
	other := newTestService(t)
	other.jwtSecret = []byte("a-completely-different-secret-value-0123456789")
	cases := map[string]string{
		"empty":           "",
		"no dot":          "abc",
		"bad base64":      "!!!.00",
		"tampered mac":    flipLastChar(good),
		"other secret":    other.signChallenge(9, purposeLogin, now.Add(time.Minute)),
		"expired":         service.signChallenge(9, purposeLogin, now.Add(-time.Second)),
		"unknown purpose": service.signChallenge(9, "other", now.Add(time.Minute)),
	}
	for name, token := range cases {
		if _, _, err := service.parseChallenge(token); !errors.Is(err, ErrInvalidChallenge) {
			t.Errorf("%s: got %v, want ErrInvalidChallenge", name, err)
		}
	}
	if userID, purpose, err := service.parseChallenge(good); err != nil || userID != 9 || purpose != purposeLogin {
		t.Fatalf("good token: %d %q %v", userID, purpose, err)
	}
}

func TestMockLogin(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	boom := errors.New("boom")
	t.Run("legacy account gets tokens", func(t *testing.T) {
		service, sender := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, "", false, fakePassword))
		expectTokens(mock)
		result, err := service.LoginWithChallenge(context.Background(), fakeEmail, fakePassword)
		if err != nil || result.Tokens == nil || result.Challenge != nil || len(sender.Sent()) != 0 {
			t.Fatalf("got %+v %v", result, err)
		}
	})
	t.Run("demo account gets tokens despite phone", func(t *testing.T) {
		service, _ := mockedService(t, now)
		service.demoEmail = "user@example.test"
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
		expectTokens(mock)
		result, err := service.LoginWithChallenge(context.Background(), fakeEmail, fakePassword)
		if err != nil || result.Tokens == nil {
			t.Fatalf("got %+v %v", result, err)
		}
	})
	t.Run("verified phone gets challenge and code", func(t *testing.T) {
		service, sender := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
		expectSend(mock, 8)
		result, err := service.LoginWithChallenge(context.Background(), fakeEmail, fakePassword)
		if err != nil || result.Tokens != nil || result.Challenge == nil || len(sender.Sent()) != 1 {
			t.Fatalf("got %+v %v", result, err)
		}
		if _, purpose, err := service.parseChallenge(result.Challenge.ChallengeToken); err != nil || purpose != purposeLogin {
			t.Fatalf("challenge purpose: %q %v", purpose, err)
		}
	})
	t.Run("send gate blocks the code before anything is sent", func(t *testing.T) {
		service, sender := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
		result, err := service.LoginWithSendGate(context.Background(), fakeEmail, fakePassword, func() bool { return false })
		if !errors.Is(err, ErrTooManyCodes) || result != nil || len(sender.Sent()) != 0 {
			t.Fatalf("got %+v %v", result, err)
		}
	})
	t.Run("send gate is not consulted for password-only logins", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, "", false, fakePassword))
		expectTokens(mock)
		gateCalls := 0
		result, err := service.LoginWithSendGate(context.Background(), fakeEmail, fakePassword, func() bool { gateCalls++; return false })
		if err != nil || result.Tokens == nil || gateCalls != 0 {
			t.Fatalf("got %+v %v gate calls %d", result, err, gateCalls)
		}
	})
	t.Run("open send gate sends the code", func(t *testing.T) {
		service, sender := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
		expectSend(mock, 8)
		result, err := service.LoginWithSendGate(context.Background(), fakeEmail, fakePassword, func() bool { return true })
		if err != nil || result.Challenge == nil || len(sender.Sent()) != 1 {
			t.Fatalf("got %+v %v", result, err)
		}
	})
	t.Run("unverified signup resumes signup challenge", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, fakePhone, false, fakePassword))
		expectSend(mock, 8)
		result, err := service.LoginWithChallenge(context.Background(), fakeEmail, fakePassword)
		if err != nil || result.Challenge == nil {
			t.Fatalf("got %+v %v", result, err)
		}
		if _, purpose, _ := service.parseChallenge(result.Challenge.ChallengeToken); purpose != purposeSignup {
			t.Fatalf("purpose = %q", purpose)
		}
	})
	t.Run("cooldown still returns the challenge", func(t *testing.T) {
		service, sender := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 8, purposeLogin, "123456", 0, now.Add(-5*time.Second)))
		result, err := service.LoginWithChallenge(context.Background(), fakeEmail, fakePassword)
		if err != nil || result.Challenge == nil || len(sender.Sent()) != 0 {
			t.Fatalf("got %+v %v", result, err)
		}
	})
	t.Run("hourly limit surfaces", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(sqlmock.NewRows(verificationColumns))
		mock.ExpectQuery(countSendsQuery).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(maxSendsPerHour))
		if _, err := service.LoginWithChallenge(context.Background(), fakeEmail, fakePassword); !errors.Is(err, ErrTooManyCodes) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("bad email and bad password are identical", func(t *testing.T) {
		service, sender := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(sqlmock.NewRows(detailColumns))
		_, unknownErr := service.LoginWithChallenge(context.Background(), "nobody@example.test", fakePassword)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, "another-password-123"))
		_, wrongErr := service.LoginWithChallenge(context.Background(), fakeEmail, fakePassword)
		if !errors.Is(unknownErr, ErrInvalidCredentials) || unknownErr.Error() != wrongErr.Error() || !errors.Is(wrongErr, ErrInvalidCredentials) {
			t.Fatalf("got %v and %v", unknownErr, wrongErr)
		}
		if len(sender.Sent()) != 0 {
			t.Fatal("no code for bad credentials")
		}
	})
	t.Run("lookup fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnError(boom)
		if _, err := service.LoginWithChallenge(context.Background(), fakeEmail, fakePassword); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("token insert fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		mock := useMockDB(t)
		mock.ExpectQuery(userByEmailQuery).WillReturnRows(detailsRow(t, 8, "", false, fakePassword))
		mock.ExpectExec(refreshInsert).WillReturnError(boom)
		if _, err := service.LoginWithChallenge(context.Background(), fakeEmail, fakePassword); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
}

func TestMockVerifyLoginChallenge(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	service, _ := mockedService(t, now)
	token := service.signChallenge(8, purposeLogin, now.Add(time.Minute))

	mock := useMockDB(t)
	mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
	mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 8, purposeLogin, "123456", 0, now))
	mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
	mock.ExpectExec(consumeQuery).WillReturnResult(sqlmock.NewResult(0, 1))
	expectTokens(mock)
	tokens, err := service.VerifyLoginChallenge(context.Background(), token, "123456")
	if err != nil || tokens.UserID != 8 {
		t.Fatalf("got %+v %v", tokens, err)
	}

	mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
	mock.ExpectQuery(activeCodeQuery).WillReturnRows(sqlmock.NewRows(verificationColumns))
	if _, err := service.VerifyLoginChallenge(context.Background(), token, "123456"); !errors.Is(err, ErrInvalidCode) {
		t.Fatalf("used code: got %v", err)
	}
}

func TestSystemClockAndGeneratorDefaults(t *testing.T) {
	service := newTestService(t)
	if time.Since(service.currentTime()) > time.Minute {
		t.Fatal("default clock should be the real time")
	}
	code, err := service.newCode()
	if err != nil || len(code) != codeDigits {
		t.Fatalf("default generator: %q %v", code, err)
	}
}

// flipLastChar returns token with its final character changed, so the signature cannot match.
func flipLastChar(token string) string {
	last := token[len(token)-1]
	replacement := byte('0')
	if last == '0' {
		replacement = '1'
	}
	return token[:len(token)-1] + string(replacement)
}

func TestMockStartAddPhone(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	boom := errors.New("boom")
	cases := []struct {
		name    string
		arrange func(mock sqlmock.Sqlmock)
		phone   string
		wantErr error
		sends   int
	}{
		{"sends a code without storing the number", func(mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, "", false, fakePassword))
			expectSend(mock, 8)
		}, fakePhoneNational, nil, 1},
		{"user lookup fails", func(mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnError(boom)
		}, fakePhoneNational, boom, 0},
		{"user is gone", func(mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(sqlmock.NewRows(detailColumns))
		}, fakePhoneNational, ErrInvalidChallenge, 0},
		{"already verified", func(mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
		}, fakePhoneNational, ErrPhoneAlreadyVerified, 0},
		{"invalid number", func(mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, "", false, fakePassword))
		}, "123", phone.ErrInvalid, 0},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			service, sender := mockedService(t, now)
			tc.arrange(useMockDB(t))
			pending, err := service.StartAddPhone(context.Background(), 8, tc.phone)
			if tc.wantErr != nil {
				if !errors.Is(err, tc.wantErr) {
					t.Fatalf("got %v, want %v", err, tc.wantErr)
				}
			} else if err != nil || pending.ChallengeToken != "" || pending.MaskedPhone == "" {
				t.Fatalf("got %+v %v", pending, err)
			}
			if len(sender.Sent()) != tc.sends {
				t.Fatalf("sends = %d, want %d", len(sender.Sent()), tc.sends)
			}
		})
	}
}

func TestMockVerifyAddPhone(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	boom := errors.New("boom")
	const setPhoneQuery = `SET phone_e164 = \$2, phone_verified_at = \$3`
	cases := []struct {
		name    string
		arrange func(service *Service, mock sqlmock.Sqlmock)
		phone   string
		wantErr error
	}{
		{"stores the verified number", func(service *Service, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, "", false, fakePassword))
			mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 8, purposeAddPhone, "123456", 0, now))
			mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
			mock.ExpectExec(consumeQuery).WillReturnResult(sqlmock.NewResult(0, 1))
			mock.ExpectExec(setPhoneQuery).WillReturnResult(sqlmock.NewResult(0, 1))
		}, fakePhoneNational, nil},
		{"storing fails", func(service *Service, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, "", false, fakePassword))
			mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 8, purposeAddPhone, "123456", 0, now))
			mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
			mock.ExpectExec(consumeQuery).WillReturnResult(sqlmock.NewResult(0, 1))
			mock.ExpectExec(setPhoneQuery).WillReturnError(boom)
		}, fakePhoneNational, boom},
		{"lookup fails", func(service *Service, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnError(boom)
		}, fakePhoneNational, boom},
		{"user is gone", func(service *Service, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(sqlmock.NewRows(detailColumns))
		}, fakePhoneNational, ErrInvalidCode},
		{"already verified", func(service *Service, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
		}, fakePhoneNational, ErrPhoneAlreadyVerified},
		{"unparseable number looks like a wrong code", func(service *Service, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, "", false, fakePassword))
		}, "123", ErrInvalidCode},
		{"wrong code", func(service *Service, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, "", false, fakePassword))
			mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 8, purposeAddPhone, "654321", 0, now))
			mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
		}, fakePhoneNational, ErrInvalidCode},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			service, _ := mockedService(t, now)
			tc.arrange(service, useMockDB(t))
			err := service.VerifyAddPhone(context.Background(), 8, tc.phone, "123456")
			if tc.wantErr == nil && err != nil || tc.wantErr != nil && !errors.Is(err, tc.wantErr) {
				t.Fatalf("got %v, want %v", err, tc.wantErr)
			}
		})
	}
}

func TestMockVerifyPhoneAndLoginVerifyStoreFailures(t *testing.T) {
	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	boom := errors.New("boom")
	t.Run("marking the phone verified fails", func(t *testing.T) {
		service, _ := mockedService(t, now)
		token := service.signChallenge(9, purposeSignup, now.Add(time.Minute))
		mock := useMockDB(t)
		mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 9, fakePhone, false, fakePassword))
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(codeRow(service, 9, purposeSignup, "123456", 0, now))
		mock.ExpectQuery(attemptsQuery).WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(1))
		mock.ExpectExec(consumeQuery).WillReturnResult(sqlmock.NewResult(0, 1))
		mock.ExpectExec(`SET phone_verified_at = \$2`).WillReturnError(boom)
		if _, err := service.VerifyPhone(context.Background(), token, "123456"); !errors.Is(err, boom) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("login code failure is propagated", func(t *testing.T) {
		service, _ := mockedService(t, now)
		token := service.signChallenge(8, purposeLogin, now.Add(time.Minute))
		mock := useMockDB(t)
		mock.ExpectQuery(userByIDQuery).WillReturnRows(detailsRow(t, 8, fakePhone, true, fakePassword))
		mock.ExpectQuery(activeCodeQuery).WillReturnRows(sqlmock.NewRows(verificationColumns))
		if _, err := service.VerifyLoginChallenge(context.Background(), token, "123456"); !errors.Is(err, ErrInvalidCode) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("random codes are six digits", func(t *testing.T) {
		code, err := randomCode()
		if err != nil || len(code) != codeDigits {
			t.Fatalf("got %q %v", code, err)
		}
	})
}
