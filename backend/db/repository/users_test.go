package repository

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/lib/pq"
)

func TestNormalizeEmail(t *testing.T) {
	if got := normalizeEmail("  User@Example.TEST "); got != "user@example.test" {
		t.Fatalf("unexpected normalized email %q", got)
	}
}

func TestCreateUserNormalizesEmailAndReturnsID(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`INSERT INTO finsight\.users`).
		WithArgs("user@example.test", "hash-value", "Ada", "Tester").
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(42))

	id, err := CreateUser(context.Background(), " User@Example.test ", "hash-value", "Ada", "Tester")
	if err != nil {
		t.Fatalf("CreateUser: %v", err)
	}
	if id != 42 {
		t.Fatalf("expected id 42, got %d", id)
	}
}

func TestCreateUserMapsUniqueViolationToErrEmailTaken(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(&pq.Error{Code: "23505"})

	if _, err := CreateUser(context.Background(), "user@example.test", "hash", "", ""); !errors.Is(err, ErrEmailTaken) {
		t.Fatalf("expected ErrEmailTaken, got %v", err)
	}
}

func TestCreateUserWrapsOtherErrors(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("connection reset")
	mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(boom)

	_, err := CreateUser(context.Background(), "user@example.test", "hash", "", "")
	if !errors.Is(err, boom) || errors.Is(err, ErrEmailTaken) {
		t.Fatalf("expected wrapped generic error, got %v", err)
	}
}

var userColumns = []string{"id", "email", "password_hash", "first_name", "last_name", "email_verified", "created_at", "updated_at"}

func TestGetUserByEmailReturnsUser(t *testing.T) {
	mock := useMockDB(t)
	created := time.Date(2025, 1, 2, 3, 4, 5, 0, time.UTC)
	mock.ExpectQuery(`SELECT .* FROM finsight\.users\s+WHERE email`).
		WithArgs("user@example.test").
		WillReturnRows(sqlmock.NewRows(userColumns).AddRow(7, "user@example.test", "hash", "Ada", "Tester", true, created, created))

	user, err := GetUserByEmail(context.Background(), "  USER@example.test")
	if err != nil {
		t.Fatalf("GetUserByEmail: %v", err)
	}
	if user == nil || user.ID != 7 || user.Email != "user@example.test" || user.PasswordHash != "hash" ||
		user.FirstName != "Ada" || user.LastName != "Tester" || !user.EmailVerified || !user.CreatedAt.Equal(created) {
		t.Fatalf("unexpected user: %+v", user)
	}
}

func TestGetUserByEmailMissingReturnsNil(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(sql.ErrNoRows)

	user, err := GetUserByEmail(context.Background(), "user@example.test")
	if err != nil || user != nil {
		t.Fatalf("expected nil, nil; got %+v, %v", user, err)
	}
}

func TestGetUserByEmailWrapsErrors(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("db down")
	mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(boom)

	if _, err := GetUserByEmail(context.Background(), "user@example.test"); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestGetUserByIDReturnsUser(t *testing.T) {
	mock := useMockDB(t)
	created := time.Date(2025, 1, 2, 3, 4, 5, 0, time.UTC)
	mock.ExpectQuery(`FROM finsight\.users\s+WHERE id`).
		WithArgs(7).
		WillReturnRows(sqlmock.NewRows(userColumns).AddRow(7, "user@example.test", "", "", "", false, created, created))

	user, err := GetUserByID(context.Background(), 7)
	if err != nil {
		t.Fatalf("GetUserByID: %v", err)
	}
	if user == nil || user.ID != 7 || user.Email != "user@example.test" || user.EmailVerified {
		t.Fatalf("unexpected user: %+v", user)
	}
}

func TestGetUserByIDMissingReturnsNil(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(sql.ErrNoRows)

	user, err := GetUserByID(context.Background(), 7)
	if err != nil || user != nil {
		t.Fatalf("expected nil, nil; got %+v, %v", user, err)
	}
}

func TestGetUserByIDWrapsErrors(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("db down")
	mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(boom)

	if _, err := GetUserByID(context.Background(), 7); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

var userDetailColumns = []string{
	"id", "email", "password_hash", "first_name", "last_name", "email_verified", "created_at", "updated_at",
	"phone_e164", "date_of_birth", "age_consent_personalization", "marketing_consent",
	"terms_accepted_version", "terms_accepted_at", "employment_status", "income_range", "referral_source",
	"financial_goals", "profile_prompt_skip_count",
}

func legacyUserRow(created time.Time, id int, hash, first, last string, verified bool) []driver.Value {
	return []driver.Value{id, "user@example.test", hash, first, last, verified, created, created,
		"", nil, false, false, "", nil, "", "", "", nil, 0}
}

func TestGetUserDetailsByIDReturnsPhoneAndProfileFields(t *testing.T) {
	mock := useMockDB(t)
	created := time.Date(2025, 1, 2, 3, 4, 5, 0, time.UTC)
	dob := time.Date(1990, 5, 6, 0, 0, 0, 0, time.UTC)
	row := []driver.Value{7, "user@example.test", "hash", "Ada", "Tester", false, created, created,
		"+12125550101", dob, true, false, "2026-01", created, "employed", "50k-75k", "friend",
		"{save,budget}", 1}
	mock.ExpectQuery(`FROM finsight\.users\s+WHERE id`).
		WillReturnRows(sqlmock.NewRows(userDetailColumns).AddRow(row...))

	user, err := GetUserDetailsByID(context.Background(), 7)
	if err != nil {
		t.Fatalf("GetUserDetailsByID: %v", err)
	}
	if user.PhoneE164 != "+12125550101" || user.DateOfBirth == nil ||
		!user.DateOfBirth.Equal(dob) || !user.AgeConsentPersonalization || user.MarketingConsent ||
		user.TermsAcceptedVersion != "2026-01" || user.TermsAcceptedAt == nil ||
		user.EmploymentStatus != "employed" || user.IncomeRange != "50k-75k" || user.ReferralSource != "friend" ||
		len(user.FinancialGoals) != 2 || user.FinancialGoals[0] != "save" || user.ProfilePromptSkipCount != 1 {
		t.Fatalf("unexpected user: %+v", user)
	}
}

func TestLegacyUserHasNoPhone(t *testing.T) {
	mock := useMockDB(t)
	created := time.Date(2025, 1, 2, 3, 4, 5, 0, time.UTC)
	mock.ExpectQuery(`FROM finsight\.users`).
		WillReturnRows(sqlmock.NewRows(userDetailColumns).AddRow(legacyUserRow(created, 7, "hash", "Ada", "Tester", false)...))
	user, err := GetUserDetailsByID(context.Background(), 7)
	if err != nil {
		t.Fatalf("GetUserDetailsByID: %v", err)
	}
	if user.PhoneE164 != "" || user.DateOfBirth != nil || user.TermsAcceptedAt != nil || len(user.FinancialGoals) != 0 {
		t.Fatalf("expected empty phone fields: %+v", user)
	}
}

func TestCreateUserWithProfileInsertsAndReturnsID(t *testing.T) {
	mock := useMockDB(t)
	dob := time.Date(1990, 5, 6, 0, 0, 0, 0, time.UTC)
	acceptedAt := time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC)
	mock.ExpectQuery(`INSERT INTO finsight\.users`).
		WithArgs("user@example.test", "hash", "Ada", "Tester", "+12125550101", dob, true, false, "2026-01", acceptedAt).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(9))

	id, err := CreateUserWithProfile(context.Background(), NewUser{
		Email: " User@Example.test ", PasswordHash: "hash", FirstName: "Ada", LastName: "Tester",
		PhoneE164: "+12125550101", DateOfBirth: dob, AgeConsentPersonalization: true,
		TermsAcceptedVersion: "2026-01", TermsAcceptedAt: acceptedAt,
	})
	if err != nil || id != 9 {
		t.Fatalf("expected id 9, got %d, %v", id, err)
	}
}

func TestCreateUserWithProfileErrors(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(&pq.Error{Code: "23505"})
	if _, err := CreateUserWithProfile(context.Background(), NewUser{}); !errors.Is(err, ErrEmailTaken) {
		t.Fatalf("expected ErrEmailTaken, got %v", err)
	}
	boom := errors.New("db down")
	mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(boom)
	if _, err := CreateUserWithProfile(context.Background(), NewUser{}); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestProfileWritesWrapErrorsAndCapSkips(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("db down")
	ctx := context.Background()
	mock.ExpectExec(`UPDATE finsight\.users`).WillReturnError(boom)
	mock.ExpectQuery(`UPDATE finsight\.users`).WillReturnError(boom)
	if err := SaveProfileState(ctx, 5, ProfileState{}); !errors.Is(err, boom) {
		t.Fatalf("SaveProfileState: %v", err)
	}
	if _, err := IncrementProfilePromptSkipCapped(ctx, 5, 2); !errors.Is(err, boom) {
		t.Fatalf("IncrementProfilePromptSkipCapped: %v", err)
	}

	mock.ExpectExec(`UPDATE finsight\.users\s+SET age_consent_personalization`).
		WithArgs(5, true, "employed", "", "friend", pq.Array([]string{"save"}), "Ada", "Tester", "+12125550103", true).
		WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectQuery(`UPDATE finsight\.users\s+SET profile_prompt_skip_count`).WithArgs(5, 2).
		WillReturnRows(sqlmock.NewRows([]string{"profile_prompt_skip_count"}).AddRow(2))
	if err := SaveProfileState(ctx, 5, ProfileState{
		AgeConsentPersonalization: true, EmploymentStatus: "employed", ReferralSource: "friend", FinancialGoals: []string{"save"},
		FirstName: "Ada", LastName: "Tester", PhoneE164: "+12125550103", MarketingConsent: true,
	}); err != nil {
		t.Fatalf("SaveProfileState: %v", err)
	}
	skips, err := IncrementProfilePromptSkipCapped(ctx, 5, 2)
	if err != nil || skips != 2 {
		t.Fatalf("expected 2, got %d, %v", skips, err)
	}
}

func TestGetUserDetailsByIDMissingAndErrors(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(sql.ErrNoRows)
	user, err := GetUserDetailsByID(context.Background(), 7)
	if err != nil || user != nil {
		t.Fatalf("expected nil, nil; got %+v, %v", user, err)
	}
	boom := errors.New("db down")
	mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(boom)
	if _, err := GetUserDetailsByID(context.Background(), 7); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}
