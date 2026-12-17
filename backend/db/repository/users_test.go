package repository

import (
	"context"
	"database/sql"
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
