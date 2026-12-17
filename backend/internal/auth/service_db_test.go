package auth

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/lib/pq"
	"golang.org/x/crypto/bcrypt"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
)

const fakeEmail = "user@example.test"
const fakePassword = "fake-password-123"

// useMockDB swaps the package-level db.DB for a sqlmock handle and restores it on cleanup.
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

var userColumns = []string{"id", "email", "password_hash", "first_name", "last_name", "email_verified", "created_at", "updated_at"}

func userRow(t *testing.T, id int, password string) *sqlmock.Rows {
	t.Helper()
	hash := ""
	if password != "" {
		hashed, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.MinCost)
		if err != nil {
			t.Fatalf("hash: %v", err)
		}
		hash = string(hashed)
	}
	now := time.Now()
	return sqlmock.NewRows(userColumns).AddRow(id, fakeEmail, hash, "", "", false, now, now)
}

func TestRegisterCreatesUserAndStoresRefreshToken(t *testing.T) {
	service := newTestService(t)
	mock := useMockDB(t)
	mock.ExpectQuery(`INSERT INTO finsight\.users`).
		WithArgs(fakeEmail, sqlmock.AnyArg(), "Ada", "Tester").
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(21))
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).
		WithArgs(21, sqlmock.AnyArg(), sqlmock.AnyArg()).
		WillReturnResult(sqlmock.NewResult(1, 1))

	access, refresh, expiresIn, userID, err := service.Register(context.Background(), fakeEmail, fakePassword, "Ada", "Tester")
	if err != nil {
		t.Fatalf("Register: %v", err)
	}
	if userID != 21 || refresh == "" || expiresIn != 60 {
		t.Fatalf("unexpected result: user=%d refresh=%q expiresIn=%d", userID, refresh, expiresIn)
	}
	parsedUser, err := parseAccessJWT(service.jwtSecret, access)
	if err != nil || parsedUser != 21 {
		t.Fatalf("access token should identify user 21, got %d, %v", parsedUser, err)
	}
}

func TestRegisterStoresOnlyTheRefreshDigest(t *testing.T) {
	service := newTestService(t)
	mock := useMockDB(t)
	mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(21))
	var storedDigest []byte
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).
		WithArgs(21, digestCapture{&storedDigest}, sqlmock.AnyArg()).
		WillReturnResult(sqlmock.NewResult(1, 1))

	_, refresh, _, _, err := service.Register(context.Background(), fakeEmail, fakePassword, "", "")
	if err != nil {
		t.Fatalf("Register: %v", err)
	}
	if string(storedDigest) != string(refreshNonceHashHex(refresh)) || string(storedDigest) == refresh {
		t.Fatal("expected the stored value to be the digest of the returned refresh token")
	}
}

// digestCapture records the byte slice argument bound to a query.
type digestCapture struct{ target *[]byte }

// Match implements sqlmock.Argument.
func (capture digestCapture) Match(value driver.Value) bool {
	bytes, ok := value.([]byte)
	if ok {
		*capture.target = bytes
	}
	return ok
}

func TestRegisterFailureModes(t *testing.T) {
	boom := errors.New("boom")
	t.Run("email already taken", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(&pq.Error{Code: "23505"})
		_, _, _, _, err := newTestService(t).Register(context.Background(), fakeEmail, fakePassword, "", "")
		if !errors.Is(err, repository.ErrEmailTaken) {
			t.Fatalf("expected ErrEmailTaken, got %v", err)
		}
	})
	t.Run("refresh token insert fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(21))
		mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnError(boom)
		_, _, _, _, err := newTestService(t).Register(context.Background(), fakeEmail, fakePassword, "", "")
		if !errors.Is(err, boom) {
			t.Fatalf("expected wrapped error, got %v", err)
		}
	})
	t.Run("password cannot be hashed", func(t *testing.T) {
		useMockDB(t)
		service := newTestService(t)
		service.bcryptCost = bcrypt.MaxCost + 1
		_, _, _, _, err := service.Register(context.Background(), fakeEmail, fakePassword, "", "")
		if err == nil {
			t.Fatal("expected hashing error")
		}
	})
}

func TestLoginIssuesTokensForValidCredentials(t *testing.T) {
	service := newTestService(t)
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.users\s+WHERE email`).WithArgs(fakeEmail).WillReturnRows(userRow(t, 8, fakePassword))
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).
		WithArgs(8, sqlmock.AnyArg(), sqlmock.AnyArg()).
		WillReturnResult(sqlmock.NewResult(1, 1))

	access, refresh, expiresIn, userID, err := service.Login(context.Background(), fakeEmail, fakePassword)
	if err != nil {
		t.Fatalf("Login: %v", err)
	}
	if userID != 8 || refresh == "" || expiresIn != 60 {
		t.Fatalf("unexpected result: user=%d refresh=%q expiresIn=%d", userID, refresh, expiresIn)
	}
	if parsedUser, err := parseAccessJWT(service.jwtSecret, access); err != nil || parsedUser != 8 {
		t.Fatalf("access token should identify user 8, got %d, %v", parsedUser, err)
	}
}

func TestLoginFailureModes(t *testing.T) {
	boom := errors.New("boom")
	cases := map[string]struct {
		arrange func(t *testing.T, mock sqlmock.Sqlmock)
		check   func(err error) bool
	}{
		"unknown user": {
			arrange: func(t *testing.T, mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(sql.ErrNoRows)
			},
			check: func(err error) bool { return errors.Is(err, ErrInvalidCredentials) },
		},
		"wrong password": {
			arrange: func(t *testing.T, mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnRows(userRow(t, 8, "a-different-password"))
			},
			check: func(err error) bool { return errors.Is(err, ErrInvalidCredentials) },
		},
		"account without a password": {
			arrange: func(t *testing.T, mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnRows(userRow(t, 8, ""))
			},
			check: func(err error) bool { return errors.Is(err, ErrInvalidCredentials) },
		},
		"lookup fails": {
			arrange: func(t *testing.T, mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(boom)
			},
			check: func(err error) bool { return errors.Is(err, boom) && !errors.Is(err, ErrInvalidCredentials) },
		},
		"refresh token insert fails": {
			arrange: func(t *testing.T, mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnRows(userRow(t, 8, fakePassword))
				mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnError(boom)
			},
			check: func(err error) bool { return errors.Is(err, boom) },
		},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			mock := useMockDB(t)
			testCase.arrange(t, mock)
			access, refresh, _, _, err := newTestService(t).Login(context.Background(), fakeEmail, fakePassword)
			if !testCase.check(err) {
				t.Fatalf("unexpected error: %v", err)
			}
			if access != "" || refresh != "" {
				t.Fatal("no tokens may be returned on failure")
			}
		})
	}
}

func TestRefreshRotatesTokenAndMintsAccessToken(t *testing.T) {
	service := newTestService(t)
	mock := useMockDB(t)
	presented := "fake-presented-refresh-token"
	mock.ExpectQuery(`FROM finsight\.refresh_tokens\s+WHERE token_hash`).
		WithArgs(refreshNonceHashHex(presented)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}).AddRow(31, 8))
	mock.ExpectBegin()
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WithArgs(31).WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).
		WithArgs(8, sqlmock.AnyArg(), sqlmock.AnyArg()).
		WillReturnResult(sqlmock.NewResult(32, 1))
	mock.ExpectCommit()

	access, next, expiresIn, err := service.Refresh(context.Background(), presented)
	if err != nil {
		t.Fatalf("Refresh: %v", err)
	}
	if next == "" || next == presented || expiresIn != 60 {
		t.Fatalf("expected a rotated token and 60s expiry, got %q, %d", next, expiresIn)
	}
	if parsedUser, err := parseAccessJWT(service.jwtSecret, access); err != nil || parsedUser != 8 {
		t.Fatalf("access token should identify user 8, got %d, %v", parsedUser, err)
	}
}

func TestRefreshFailureModes(t *testing.T) {
	boom := errors.New("boom")
	cases := map[string]struct {
		arrange func(mock sqlmock.Sqlmock)
		check   func(err error) bool
	}{
		"unknown token": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}))
			},
			check: func(err error) bool { return errors.Is(err, ErrInvalidRefreshToken) },
		},
		"lookup fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnError(boom)
			},
			check: func(err error) bool { return errors.Is(err, boom) },
		},
		"rotation fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}).AddRow(31, 8))
				mock.ExpectBegin().WillReturnError(boom)
			},
			check: func(err error) bool { return errors.Is(err, boom) },
		},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			mock := useMockDB(t)
			testCase.arrange(mock)
			access, next, _, err := newTestService(t).Refresh(context.Background(), "fake-refresh-token")
			if !testCase.check(err) {
				t.Fatalf("unexpected error: %v", err)
			}
			if access != "" || next != "" {
				t.Fatal("no tokens may be returned on failure")
			}
		})
	}
}

func TestLogoutRevokeRevokesActiveToken(t *testing.T) {
	mock := useMockDB(t)
	presented := "fake-presented-refresh-token"
	mock.ExpectQuery(`FROM finsight\.refresh_tokens`).
		WithArgs(refreshNonceHashHex(presented)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}).AddRow(31, 8))
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens\s+SET revoked_at`).WithArgs(31).WillReturnResult(sqlmock.NewResult(0, 1))

	if err := newTestService(t).LogoutRevoke(context.Background(), presented); err != nil {
		t.Fatalf("LogoutRevoke: %v", err)
	}
}

func TestLogoutRevokeIsNoOpForUnknownToken(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}))
	if err := newTestService(t).LogoutRevoke(context.Background(), "fake-unknown-token"); err != nil {
		t.Fatalf("expected nil for an unknown token, got %v", err)
	}
}

func TestLogoutRevokeFailureModes(t *testing.T) {
	boom := errors.New("boom")
	t.Run("lookup fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnError(boom)
		if err := newTestService(t).LogoutRevoke(context.Background(), "fake-token"); !errors.Is(err, boom) {
			t.Fatalf("expected wrapped error, got %v", err)
		}
	})
	t.Run("revoke fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}).AddRow(31, 8))
		mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnError(boom)
		if err := newTestService(t).LogoutRevoke(context.Background(), "fake-token"); !errors.Is(err, boom) {
			t.Fatalf("expected wrapped error, got %v", err)
		}
	})
}
