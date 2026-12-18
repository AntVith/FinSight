package repository_test

import (
	"context"
	"testing"
	"time"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/testdb"
)

func TestDeleteStaleUnverifiedSignupsOnlyRemovesOldPendingSignups(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	dob := time.Date(1990, 5, 6, 0, 0, 0, 0, time.UTC)
	now := time.Now().UTC()

	createPending := func(email string) int {
		id, err := repository.CreateUserPending(ctx, repository.PendingUser{
			Email: email, PasswordHash: "hash", FirstName: "Ada", LastName: "Tester",
			PhoneE164: "+12125550101", DateOfBirth: dob, TermsAcceptedVersion: "v1", TermsAcceptedAt: now,
		})
		if err != nil {
			t.Fatalf("create pending %s: %v", email, err)
		}
		t.Cleanup(func() { deleteUser(t, email) })
		return id
	}
	backdate := func(id int) {
		if _, err := db.DB.ExecContext(ctx, `UPDATE finsight.users SET created_at = NOW() - INTERVAL '48 hours' WHERE id = $1`, id); err != nil {
			t.Fatalf("backdate: %v", err)
		}
	}
	exists := func(id int) bool {
		var total int
		if err := db.DB.QueryRowContext(ctx, `SELECT COUNT(*) FROM finsight.users WHERE id = $1`, id).Scan(&total); err != nil {
			t.Fatalf("count: %v", err)
		}
		return total == 1
	}

	stale := createPending("purge-stale@example.test")
	backdate(stale)
	fresh := createPending("purge-fresh@example.test")
	verified := createPending("purge-verified@example.test")
	backdate(verified)
	if err := repository.MarkPhoneVerified(ctx, verified, now); err != nil {
		t.Fatalf("verify: %v", err)
	}
	legacy, err := repository.CreateUser(ctx, "purge-legacy@example.test", "hash", "Ada", "Tester")
	if err != nil {
		t.Fatalf("create legacy: %v", err)
	}
	t.Cleanup(func() { deleteUser(t, "purge-legacy@example.test") })
	backdate(legacy)
	if err := repository.SetUserPhone(ctx, legacy, "+12125550102"); err != nil {
		t.Fatalf("set phone: %v", err)
	}

	removed, err := repository.DeleteStaleUnverifiedSignups(ctx, 24*time.Hour)
	if err != nil {
		t.Fatalf("purge: %v", err)
	}
	if removed < 1 || exists(stale) {
		t.Fatalf("stale pending signup should be gone (removed %d)", removed)
	}
	if !exists(fresh) || !exists(verified) || !exists(legacy) {
		t.Fatal("fresh, verified and legacy users must survive the purge")
	}
}
