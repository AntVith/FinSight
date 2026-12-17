package repository

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestInsertRefreshToken(t *testing.T) {
	mock := useMockDB(t)
	expires := time.Date(2030, 1, 1, 0, 0, 0, 0, time.UTC)
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).
		WithArgs(5, []byte("digest"), expires).
		WillReturnResult(sqlmock.NewResult(1, 1))

	if err := InsertRefreshToken(context.Background(), 5, []byte("digest"), expires); err != nil {
		t.Fatalf("InsertRefreshToken: %v", err)
	}
}

func TestInsertRefreshTokenWrapsErrors(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("insert failed")
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnError(boom)

	if err := InsertRefreshToken(context.Background(), 5, []byte("d"), time.Now()); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestGetActiveRefreshTokenByHash(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.refresh_tokens\s+WHERE token_hash`).
		WithArgs([]byte("digest")).
		WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}).AddRow(11, 5))

	tokenID, userID, err := GetActiveRefreshTokenByHash(context.Background(), []byte("digest"))
	if err != nil || tokenID != 11 || userID != 5 {
		t.Fatalf("expected 11, 5, nil; got %d, %d, %v", tokenID, userID, err)
	}
}

func TestGetActiveRefreshTokenByHashNotFound(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.refresh_tokens`).
		WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}))

	tokenID, userID, err := GetActiveRefreshTokenByHash(context.Background(), []byte("digest"))
	if err != nil || tokenID != 0 || userID != 0 {
		t.Fatalf("expected zero values and nil error; got %d, %d, %v", tokenID, userID, err)
	}
}

func TestGetActiveRefreshTokenByHashWrapsErrors(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("db down")
	mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnError(boom)

	if _, _, err := GetActiveRefreshTokenByHash(context.Background(), []byte("d")); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestRevokeRefreshToken(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens\s+SET revoked_at`).
		WithArgs(11).
		WillReturnResult(sqlmock.NewResult(0, 1))

	if err := RevokeRefreshToken(context.Background(), 11); err != nil {
		t.Fatalf("RevokeRefreshToken: %v", err)
	}
}

func TestRevokeRefreshTokenNothingRevoked(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(0, 0))

	err := RevokeRefreshToken(context.Background(), 11)
	if err == nil || !strings.Contains(err.Error(), "not found or already revoked") {
		t.Fatalf("expected already revoked error, got %v", err)
	}
}

func TestRevokeRefreshTokenWrapsExecError(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("exec failed")
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnError(boom)

	if err := RevokeRefreshToken(context.Background(), 11); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestRevokeRefreshTokenWrapsRowsAffectedError(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("no rows affected support")
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewErrorResult(boom))

	if err := RevokeRefreshToken(context.Background(), 11); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestRevokeAllRefreshTokensForUser(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens\s+SET revoked_at .* user_id`).
		WithArgs(5).
		WillReturnResult(sqlmock.NewResult(0, 3))

	if err := RevokeAllRefreshTokensForUser(context.Background(), 5); err != nil {
		t.Fatalf("RevokeAllRefreshTokensForUser: %v", err)
	}
}

func TestRevokeAllRefreshTokensForUserWrapsErrors(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("exec failed")
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnError(boom)

	if err := RevokeAllRefreshTokensForUser(context.Background(), 5); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestReplaceRefreshTokenRotatesInTransaction(t *testing.T) {
	mock := useMockDB(t)
	expires := time.Date(2030, 1, 1, 0, 0, 0, 0, time.UTC)
	mock.ExpectBegin()
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WithArgs(11).WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).
		WithArgs(5, []byte("next"), expires).
		WillReturnResult(sqlmock.NewResult(12, 1))
	mock.ExpectCommit()

	if err := ReplaceRefreshToken(context.Background(), 11, 5, []byte("next"), expires); err != nil {
		t.Fatalf("ReplaceRefreshToken: %v", err)
	}
}

func TestReplaceRefreshTokenFailureModes(t *testing.T) {
	boom := errors.New("boom")
	cases := map[string]struct {
		arrange func(mock sqlmock.Sqlmock)
		want    string
	}{
		"begin fails": {
			arrange: func(mock sqlmock.Sqlmock) { mock.ExpectBegin().WillReturnError(boom) },
			want:    "beginning refresh token transaction",
		},
		"revoke fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnError(boom)
				mock.ExpectRollback()
			},
			want: "revoking rotated refresh token",
		},
		"rows affected fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewErrorResult(boom))
				mock.ExpectRollback()
			},
			want: "reading revoke rows",
		},
		"already revoked": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(0, 0))
				mock.ExpectRollback()
			},
			want: "already revoked",
		},
		"insert fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(0, 1))
				mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnError(boom)
				mock.ExpectRollback()
			},
			want: "inserting replacement refresh token",
		},
		"commit fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(0, 1))
				mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(1, 1))
				mock.ExpectCommit().WillReturnError(boom)
			},
			want: "committing refresh token rotation",
		},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			mock := useMockDB(t)
			testCase.arrange(mock)
			err := ReplaceRefreshToken(context.Background(), 11, 5, []byte("next"), time.Now())
			if err == nil || !strings.Contains(err.Error(), testCase.want) {
				t.Fatalf("expected error containing %q, got %v", testCase.want, err)
			}
		})
	}
}
