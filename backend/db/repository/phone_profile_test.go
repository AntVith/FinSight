package repository_test

import (
	"context"
	"database/sql"
	"os"
	"testing"
	"time"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/testdb"
)

func deleteUser(t *testing.T, email string) {
	t.Helper()
	if _, err := db.DB.ExecContext(context.Background(), `DELETE FROM finsight.users WHERE email = $1`, email); err != nil {
		t.Fatalf("cleanup user: %v", err)
	}
}

func TestMigration006RerunsAndKeepsLegacyRowsValid(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	if err := db.RunMigrations(ctx); err != nil {
		t.Fatalf("second run: %v", err)
	}
	// The runner skips applied files, so execute the SQL directly to prove idempotence.
	script, err := os.ReadFile("../migrations/006_phone_profile.sql")
	if err != nil {
		t.Fatalf("read migration: %v", err)
	}
	for run := 1; run <= 2; run++ {
		if _, err := db.DB.ExecContext(ctx, string(script)); err != nil {
			t.Fatalf("direct run %d: %v", run, err)
		}
	}

	legacyID, err := repository.CreateUser(ctx, "legacy-phone@example.test", "hash", "Ada", "Tester")
	if err != nil {
		t.Fatalf("create legacy: %v", err)
	}
	t.Cleanup(func() { deleteUser(t, "legacy-phone@example.test") })

	user, err := repository.GetUserDetailsByID(ctx, legacyID)
	if err != nil || user == nil {
		t.Fatalf("load legacy: %v", err)
	}
	if user.PhoneE164 != "" || user.DateOfBirth != nil ||
		user.AgeConsentPersonalization || user.MarketingConsent || user.ProfilePromptSkipCount != 0 {
		t.Fatalf("legacy row should have empty phone fields: %+v", user)
	}
}

func TestPhoneIsNotUnique(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	dob := time.Date(1990, 5, 6, 0, 0, 0, 0, time.UTC)
	now := time.Now().UTC()
	for _, email := range []string{"shared-a@example.test", "shared-b@example.test"} {
		email := email
		t.Cleanup(func() { deleteUser(t, email) })
		if _, err := repository.CreateUserWithProfile(ctx, repository.NewUser{
			Email: email, PasswordHash: "hash", FirstName: "Ada", LastName: "Tester",
			PhoneE164: "+12125550101", DateOfBirth: dob, TermsAcceptedVersion: "2026-01", TermsAcceptedAt: now,
		}); err != nil {
			t.Fatalf("create %s sharing a phone: %v", email, err)
		}
	}
}

func TestSignupAndProfileRoundTrip(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	dob := time.Date(1990, 5, 6, 0, 0, 0, 0, time.UTC)
	now := time.Now().UTC().Truncate(time.Second)
	email := "profile-flow@example.test"
	t.Cleanup(func() { deleteUser(t, email) })

	userID, err := repository.CreateUserWithProfile(ctx, repository.NewUser{
		Email: email, PasswordHash: "hash", FirstName: "Ada", LastName: "Tester",
		PhoneE164: "+12125550103", DateOfBirth: dob, AgeConsentPersonalization: true,
		TermsAcceptedVersion: "2026-01", TermsAcceptedAt: now,
	})
	if err != nil {
		t.Fatalf("create user: %v", err)
	}
	if _, err := repository.CreateUserWithProfile(ctx, repository.NewUser{Email: email}); err != repository.ErrEmailTaken {
		t.Fatalf("expected ErrEmailTaken, got %v", err)
	}

	user, _ := repository.GetUserDetailsByID(ctx, userID)
	if user.PhoneE164 != "+12125550103" || user.DateOfBirth == nil ||
		user.DateOfBirth.Format("2006-01-02") != "1990-05-06" || !user.AgeConsentPersonalization ||
		user.TermsAcceptedAt == nil {
		t.Fatalf("unexpected user: %+v", user)
	}

	if err := repository.SaveProfileState(ctx, userID, repository.ProfileState{
		AgeConsentPersonalization: true, EmploymentStatus: "employed_full_time", FinancialGoals: []string{"invest", "budget_better"},
	}); err != nil {
		t.Fatalf("save profile: %v", err)
	}
	for expected := 1; expected <= 2; expected++ {
		if skips, err := repository.IncrementProfilePromptSkipCapped(ctx, userID, 2); err != nil || skips != expected {
			t.Fatalf("skip %d: got %d, %v", expected, skips, err)
		}
	}
	if skips, _ := repository.IncrementProfilePromptSkipCapped(ctx, userID, 2); skips != 2 {
		t.Fatalf("skip count must cap at 2, got %d", skips)
	}
	user, _ = repository.GetUserDetailsByID(ctx, userID)
	if user.EmploymentStatus != "employed_full_time" || len(user.FinancialGoals) != 2 || user.IncomeRange != "" {
		t.Fatalf("unexpected profile: %+v", user)
	}
}

func TestUserWithoutPhoneStoresNull(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	email := "no-phone@example.test"
	t.Cleanup(func() { deleteUser(t, email) })
	if _, err := repository.CreateUserWithProfile(ctx, repository.NewUser{
		Email: email, PasswordHash: "hash", FirstName: "Ada", LastName: "Tester",
		DateOfBirth: time.Date(1990, 5, 6, 0, 0, 0, 0, time.UTC), TermsAcceptedVersion: "2026-01", TermsAcceptedAt: time.Now(),
	}); err != nil {
		t.Fatalf("create user: %v", err)
	}
	var stored sql.NullString
	if err := db.DB.QueryRowContext(ctx, `SELECT phone_e164 FROM finsight.users WHERE email = $1`, email).Scan(&stored); err != nil {
		t.Fatalf("query phone: %v", err)
	}
	if stored.Valid {
		t.Fatalf("an omitted phone must be NULL, got %q", stored.String)
	}
}

func TestUsersSchemaHasNoVerificationArtifacts(t *testing.T) {
	testdb.Open(t)
	var leftovers int
	if err := db.DB.QueryRowContext(context.Background(), `
		SELECT (SELECT COUNT(*) FROM information_schema.tables
		        WHERE table_schema = 'finsight' AND table_name = 'phone_verifications')
		     + (SELECT COUNT(*) FROM information_schema.columns
		        WHERE table_schema = 'finsight' AND table_name = 'users' AND column_name = 'phone_verified_at')
	`).Scan(&leftovers); err != nil {
		t.Fatalf("query schema: %v", err)
	}
	if leftovers != 0 {
		t.Fatalf("verification artifacts must not exist, found %d leftovers", leftovers)
	}
}

func TestUsersTableStoresNoAgeBracketColumn(t *testing.T) {
	testdb.Open(t)
	var count int
	if err := db.DB.QueryRowContext(context.Background(), `
		SELECT COUNT(*) FROM information_schema.columns
		WHERE table_schema = 'finsight' AND table_name = 'users' AND column_name LIKE '%age_bracket%'
	`).Scan(&count); err != nil {
		t.Fatalf("query columns: %v", err)
	}
	if count != 0 {
		t.Fatalf("finsight.users must store the date of birth only, found %d age bracket columns", count)
	}
}
