package repository

import (
	"context"
	"database/sql"
	"errors"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

var verificationColumns = []string{
	"id", "user_id", "purpose", "phone_e164", "code_hash", "salt", "expires_at", "attempts", "created_at", "consumed_at",
}

func TestInsertPhoneVerification(t *testing.T) {
	mock := useMockDB(t)
	expires := time.Date(2026, 1, 2, 0, 10, 0, 0, time.UTC)
	mock.ExpectQuery(`INSERT INTO finsight\.phone_verifications`).
		WithArgs(3, "signup", "+15555550101", "hash", "salt", expires).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(11))

	id, err := InsertPhoneVerification(context.Background(), PhoneVerification{
		UserID: 3, Purpose: "signup", PhoneE164: "+15555550101", CodeHash: "hash", Salt: "salt", ExpiresAt: expires,
	})
	if err != nil || id != 11 {
		t.Fatalf("expected 11, got %d, %v", id, err)
	}
}

func TestGetLatestActivePhoneVerification(t *testing.T) {
	mock := useMockDB(t)
	now := time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC)
	mock.ExpectQuery(`FROM finsight\.phone_verifications\s+WHERE user_id`).
		WithArgs(3, "+15555550101", "signup", now).
		WillReturnRows(sqlmock.NewRows(verificationColumns).
			AddRow(11, 3, "signup", "+15555550101", "hash", "salt", now.Add(time.Minute), 2, now, nil))
	found, err := GetLatestActivePhoneVerification(context.Background(), 3, "+15555550101", "signup", now)
	if err != nil || found == nil || found.ID != 11 || found.Attempts != 2 || found.ConsumedAt != nil {
		t.Fatalf("unexpected: %+v, %v", found, err)
	}

	mock.ExpectQuery(`FROM finsight\.phone_verifications`).
		WillReturnRows(sqlmock.NewRows(verificationColumns).
			AddRow(12, 3, "signup", "+15555550101", "hash", "salt", now.Add(time.Minute), 0, now, now))
	found, err = GetLatestActivePhoneVerification(context.Background(), 3, "+15555550101", "signup", now)
	if err != nil || found.ConsumedAt == nil {
		t.Fatalf("expected consumed_at, got %+v, %v", found, err)
	}
}

func TestGetLatestActivePhoneVerificationMissingAndError(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.phone_verifications`).WillReturnError(sql.ErrNoRows)
	found, err := GetLatestActivePhoneVerification(context.Background(), 3, "+15555550101", "signup", time.Now())
	if err != nil || found != nil {
		t.Fatalf("expected nil, nil; got %+v, %v", found, err)
	}
	boom := errors.New("db down")
	mock.ExpectQuery(`FROM finsight\.phone_verifications`).WillReturnError(boom)
	if _, err := GetLatestActivePhoneVerification(context.Background(), 3, "+15555550101", "signup", time.Now()); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestIncrementAndConsumeAndInvalidateAndCount(t *testing.T) {
	mock := useMockDB(t)
	now := time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC)
	ctx := context.Background()
	mock.ExpectQuery(`UPDATE finsight\.phone_verifications\s+SET attempts = attempts \+ 1\s+WHERE id = \$1 AND attempts < \$2`).WithArgs(11, 5).
		WillReturnRows(sqlmock.NewRows([]string{"attempts"}).AddRow(3))
	mock.ExpectQuery(`SET attempts`).WithArgs(11, 5).WillReturnRows(sqlmock.NewRows([]string{"attempts"}))
	mock.ExpectExec(`SET consumed_at = \$2`).WithArgs(11, now).WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec(`SET consumed_at = \$2`).WithArgs(11, now).WillReturnResult(sqlmock.NewResult(0, 0))
	mock.ExpectExec(`SET consumed_at = \$3`).WithArgs(3, "signup", now).WillReturnResult(sqlmock.NewResult(0, 2))
	mock.ExpectQuery(`SELECT COUNT`).WithArgs("+15555550101", now).
		WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(4))

	if attempts, claimed, err := ClaimPhoneVerificationAttempt(ctx, 11, 5); err != nil || !claimed || attempts != 3 {
		t.Fatalf("attempts %d claimed %v, %v", attempts, claimed, err)
	}
	if _, claimed, err := ClaimPhoneVerificationAttempt(ctx, 11, 5); err != nil || claimed {
		t.Fatalf("a capped row must not be claimable, got %v, %v", claimed, err)
	}
	if ok, err := ConsumePhoneVerification(ctx, 11, now); err != nil || !ok {
		t.Fatalf("first consume %v, %v", ok, err)
	}
	if ok, err := ConsumePhoneVerification(ctx, 11, now); err != nil || ok {
		t.Fatalf("second consume should report false, got %v, %v", ok, err)
	}
	if err := InvalidatePhoneVerifications(ctx, 3, "signup", now); err != nil {
		t.Fatalf("invalidate: %v", err)
	}
	if sends, err := CountPhoneVerificationSendsSince(ctx, "+15555550101", now); err != nil || sends != 4 {
		t.Fatalf("sends %d, %v", sends, err)
	}
}

func TestPhoneVerificationErrorsAreWrapped(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("db down")
	ctx := context.Background()
	mock.ExpectQuery(`INSERT`).WillReturnError(boom)
	mock.ExpectQuery(`UPDATE`).WillReturnError(boom)
	mock.ExpectExec(`UPDATE`).WillReturnError(boom)
	mock.ExpectExec(`UPDATE`).WillReturnError(boom)
	mock.ExpectQuery(`SELECT COUNT`).WillReturnError(boom)

	if _, err := InsertPhoneVerification(ctx, PhoneVerification{}); !errors.Is(err, boom) {
		t.Fatalf("insert: %v", err)
	}
	if _, _, err := ClaimPhoneVerificationAttempt(ctx, 1, 5); !errors.Is(err, boom) {
		t.Fatalf("increment: %v", err)
	}
	if _, err := ConsumePhoneVerification(ctx, 1, time.Now()); !errors.Is(err, boom) {
		t.Fatalf("consume: %v", err)
	}
	if err := InvalidatePhoneVerifications(ctx, 1, "signup", time.Now()); !errors.Is(err, boom) {
		t.Fatalf("invalidate: %v", err)
	}
	if _, err := CountPhoneVerificationSendsSince(ctx, "+15555550101", time.Now()); !errors.Is(err, boom) {
		t.Fatalf("count: %v", err)
	}
}
