package repository_test

import (
	"context"
	"os"
	"sync"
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
	if user.PhoneE164 != "" || user.PhoneVerifiedAt != nil || user.DateOfBirth != nil ||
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
		if _, err := repository.CreateUserPending(ctx, repository.PendingUser{
			Email: email, PasswordHash: "hash", FirstName: "Ada", LastName: "Tester",
			PhoneE164: "+15555550101", DateOfBirth: dob, TermsAcceptedVersion: "2026-01", TermsAcceptedAt: now,
		}); err != nil {
			t.Fatalf("create %s sharing a phone: %v", email, err)
		}
	}
}

func TestPendingUserVerificationFlow(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	dob := time.Date(1990, 5, 6, 0, 0, 0, 0, time.UTC)
	now := time.Now().UTC().Truncate(time.Second)
	email := "pending-flow@example.test"
	t.Cleanup(func() { deleteUser(t, email) })

	userID, err := repository.CreateUserPending(ctx, repository.PendingUser{
		Email: email, PasswordHash: "hash", FirstName: "Ada", LastName: "Tester",
		PhoneE164: "+15555550103", DateOfBirth: dob, AgeConsentPersonalization: true,
		TermsAcceptedVersion: "2026-01", TermsAcceptedAt: now,
	})
	if err != nil {
		t.Fatalf("create pending: %v", err)
	}
	if _, err := repository.CreateUserPending(ctx, repository.PendingUser{Email: email}); err != repository.ErrEmailTaken {
		t.Fatalf("expected ErrEmailTaken, got %v", err)
	}

	user, _ := repository.GetUserDetailsByEmail(ctx, email)
	if user.PhoneE164 != "+15555550103" || user.PhoneVerifiedAt != nil || user.DateOfBirth == nil ||
		user.DateOfBirth.Format("2006-01-02") != "1990-05-06" || !user.AgeConsentPersonalization {
		t.Fatalf("unexpected pending user: %+v", user)
	}

	first, err := repository.InsertPhoneVerification(ctx, repository.PhoneVerification{
		UserID: userID, Purpose: "signup", PhoneE164: "+15555550103", CodeHash: "h1", Salt: "s1", ExpiresAt: now.Add(10 * time.Minute),
	})
	if err != nil {
		t.Fatalf("insert: %v", err)
	}
	if err := repository.InvalidatePhoneVerifications(ctx, userID, "signup", now); err != nil {
		t.Fatalf("invalidate: %v", err)
	}
	if found, _ := repository.GetLatestActivePhoneVerification(ctx, userID, "+15555550103", "signup", now); found != nil {
		t.Fatalf("invalidated code must not be active")
	}
	second, _ := repository.InsertPhoneVerification(ctx, repository.PhoneVerification{
		UserID: userID, Purpose: "signup", PhoneE164: "+15555550103", CodeHash: "h2", Salt: "s2", ExpiresAt: now.Add(10 * time.Minute),
	})
	found, err := repository.GetLatestActivePhoneVerification(ctx, userID, "+15555550103", "signup", now)
	if err != nil || found == nil || found.ID != second || found.ID == first {
		t.Fatalf("expected latest active %d, got %+v, %v", second, found, err)
	}
	if expired, _ := repository.GetLatestActivePhoneVerification(ctx, userID, "+15555550103", "signup", now.Add(time.Hour)); expired != nil {
		t.Fatalf("expired code must not be active")
	}
	if attempts, claimed, _ := repository.ClaimPhoneVerificationAttempt(ctx, second, 5); !claimed || attempts != 1 {
		t.Fatalf("expected 1 attempt, got %d (claimed %v)", attempts, claimed)
	}
	if sends, _ := repository.CountPhoneVerificationSendsSince(ctx, "+15555550103", now.Add(-time.Hour)); sends != 2 {
		t.Fatalf("expected 2 sends, got %d", sends)
	}
	if ok, _ := repository.ConsumePhoneVerification(ctx, second, now); !ok {
		t.Fatalf("first consume should succeed")
	}
	if ok, _ := repository.ConsumePhoneVerification(ctx, second, now); ok {
		t.Fatalf("second consume should fail")
	}

	if err := repository.MarkPhoneVerified(ctx, userID, now); err != nil {
		t.Fatalf("mark verified: %v", err)
	}
	if err := repository.UpdateProfile(ctx, userID, repository.ProfileUpdate{
		EmploymentStatus: "employed", FinancialGoals: []string{"save", "budget"}, MarketingConsent: true,
	}); err != nil {
		t.Fatalf("update profile: %v", err)
	}
	if skips, err := repository.IncrementProfilePromptSkip(ctx, userID); err != nil || skips != 1 {
		t.Fatalf("skip count %d, %v", skips, err)
	}
	user, _ = repository.GetUserDetailsByID(ctx, userID)
	if user.PhoneVerifiedAt == nil || user.EmploymentStatus != "employed" || len(user.FinancialGoals) != 2 ||
		!user.MarketingConsent || user.IncomeRange != "" || user.ProfilePromptSkipCount != 1 {
		t.Fatalf("unexpected profile: %+v", user)
	}
	if err := repository.SetUserPhone(ctx, userID, "+15555550104"); err != nil {
		t.Fatalf("set phone: %v", err)
	}
	user, _ = repository.GetUserDetailsByID(ctx, userID)
	if user.PhoneE164 != "+15555550104" || user.PhoneVerifiedAt != nil {
		t.Fatalf("phone change should clear verification: %+v", user)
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

func TestConcurrentGuessesCannotExceedTheAttemptCap(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	email := "attempt-cap@example.test"
	t.Cleanup(func() { deleteUser(t, email) })
	userID, err := repository.CreateUserPending(ctx, repository.PendingUser{
		Email: email, PasswordHash: "hash", FirstName: "Ada", LastName: "Tester",
		PhoneE164: "+15555550104", DateOfBirth: time.Date(1990, 5, 6, 0, 0, 0, 0, time.UTC),
		TermsAcceptedVersion: "2026-01", TermsAcceptedAt: time.Now().UTC(),
	})
	if err != nil {
		t.Fatalf("create pending: %v", err)
	}
	verificationID, err := repository.InsertPhoneVerification(ctx, repository.PhoneVerification{
		UserID: userID, Purpose: "signup", PhoneE164: "+15555550104", CodeHash: "h", Salt: "s",
		ExpiresAt: time.Now().UTC().Add(10 * time.Minute),
	})
	if err != nil {
		t.Fatalf("insert code: %v", err)
	}

	const maxAttempts, guessers = 5, 25
	var wg sync.WaitGroup
	var mu sync.Mutex
	claimedCount := 0
	for i := 0; i < guessers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, claimed, claimErr := repository.ClaimPhoneVerificationAttempt(ctx, verificationID, maxAttempts)
			if claimErr != nil {
				t.Errorf("claim: %v", claimErr)
				return
			}
			if claimed {
				mu.Lock()
				claimedCount++
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	if claimedCount != maxAttempts {
		t.Fatalf("exactly %d guesses may be claimed, got %d", maxAttempts, claimedCount)
	}
}
