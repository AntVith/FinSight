package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/lib/pq"

	"github.com/AntVith/FinSight/backend/db"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
)

const (
	fakeEmail    = "demo@example.test"
	fakePassword = "fake-password-123"
)

var userColumns = []string{"id", "email", "password_hash", "first_name", "last_name", "email_verified", "created_at", "updated_at"}

func useMockDB(t *testing.T) sqlmock.Sqlmock {
	t.Helper()
	mockDB, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("sqlmock.New: %v", err)
	}
	previous := db.DB
	db.DB = mockDB
	t.Cleanup(func() {
		db.DB = previous
		if err := mock.ExpectationsWereMet(); err != nil {
			t.Errorf("unmet sqlmock expectations: %v", err)
		}
		_ = mockDB.Close()
	})
	return mock
}

func newAuthService(t *testing.T) *finsightAuth.Service {
	t.Helper()
	secret := make([]byte, 24)
	if _, err := rand.Read(secret); err != nil {
		t.Fatalf("rand: %v", err)
	}
	t.Setenv("JWT_SECRET", hex.EncodeToString(secret))
	service, err := finsightAuth.NewFromEnv()
	if err != nil {
		t.Fatalf("NewFromEnv: %v", err)
	}
	return service
}

func existingUserRows(id int) *sqlmock.Rows {
	now := time.Now()
	return sqlmock.NewRows(userColumns).AddRow(id, fakeEmail, "", "", "", false, now, now)
}

func TestMustWorkingDirReturnsAPath(t *testing.T) {
	if got := mustWorkingDir(); got == "" || got == "<unknown>" {
		t.Fatalf("expected a real working directory, got %q", got)
	}
}

func TestEnsureDemoUserExistsReusesExistingUser(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`SELECT .* FROM finsight\.users`).WillReturnRows(existingUserRows(7))

	id, created, err := ensureDemoUserExists(context.Background(), newAuthService(t), fakeEmail, fakePassword)
	if err != nil || id != 7 || created {
		t.Fatalf("expected existing user 7 and created=false, got %d, %v, %v", id, created, err)
	}
}

func TestEnsureDemoUserExistsRegistersMissingUser(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`SELECT .* FROM finsight\.users`).WillReturnRows(sqlmock.NewRows(userColumns))
	mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(12))
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(1, 1))

	id, created, err := ensureDemoUserExists(context.Background(), newAuthService(t), fakeEmail, fakePassword)
	if err != nil || id != 12 || !created {
		t.Fatalf("expected new user 12 and created=true, got %d, %v, %v", id, created, err)
	}
}

func TestEnsureDemoUserExistsRecoversFromRegistrationRace(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`SELECT .* FROM finsight\.users`).WillReturnRows(sqlmock.NewRows(userColumns))
	mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(&pq.Error{Code: "23505"})
	mock.ExpectQuery(`SELECT .* FROM finsight\.users`).WillReturnRows(existingUserRows(9))

	id, created, err := ensureDemoUserExists(context.Background(), newAuthService(t), fakeEmail, fakePassword)
	if err != nil || id != 9 || created {
		t.Fatalf("expected the racing user 9 and created=false, got %d, %v, %v", id, created, err)
	}
}

func TestEnsureDemoUserExistsFailureModes(t *testing.T) {
	boom := errors.New("boom")
	t.Run("initial lookup fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`SELECT .* FROM finsight\.users`).WillReturnError(boom)
		if _, _, err := ensureDemoUserExists(context.Background(), newAuthService(t), fakeEmail, fakePassword); !errors.Is(err, boom) {
			t.Fatalf("expected wrapped lookup error, got %v", err)
		}
	})
	t.Run("registration fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`SELECT .* FROM finsight\.users`).WillReturnRows(sqlmock.NewRows(userColumns))
		mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(boom)
		if _, _, err := ensureDemoUserExists(context.Background(), newAuthService(t), fakeEmail, fakePassword); !errors.Is(err, boom) {
			t.Fatalf("expected wrapped register error, got %v", err)
		}
	})
	t.Run("race lookup finds nothing", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`SELECT .* FROM finsight\.users`).WillReturnRows(sqlmock.NewRows(userColumns))
		mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(&pq.Error{Code: "23505"})
		mock.ExpectQuery(`SELECT .* FROM finsight\.users`).WillReturnRows(sqlmock.NewRows(userColumns))
		if _, _, err := ensureDemoUserExists(context.Background(), newAuthService(t), fakeEmail, fakePassword); err == nil {
			t.Fatal("expected a race-condition error")
		}
	})
}
