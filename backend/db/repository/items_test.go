package repository

import (
	"context"
	"database/sql/driver"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/lib/pq"

	"github.com/AntVith/FinSight/backend/internal/crypto"
)

// fakeEncryptionKey is a throwaway 32 character key used only by tests.
const fakeEncryptionKey = "abcdefghijklmnopqrstuvwxyz012345"

func TestSaveItemStoresCiphertextNotPlaintext(t *testing.T) {
	t.Setenv("ENCRYPTION_KEY", fakeEncryptionKey)
	mock := useMockDB(t)
	mock.ExpectQuery(`INSERT INTO finsight\.items`).
		WithArgs(2, "fake-item-1", notEqualTo{forbidden: "fake-access-token"}, "Test Bank").
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(9))

	id, err := SaveItem(context.Background(), 2, "fake-access-token", "fake-item-1", "Test Bank")
	if err != nil || id != 9 {
		t.Fatalf("expected 9, nil; got %d, %v", id, err)
	}
}

// notEqualTo matches any non-empty string argument that differs from the forbidden value.
type notEqualTo struct{ forbidden string }

// Match implements sqlmock.Argument.
func (matcher notEqualTo) Match(value driver.Value) bool {
	text, ok := value.(string)
	return ok && text != "" && text != matcher.forbidden
}

func TestSaveItemRequiresEncryptionKey(t *testing.T) {
	t.Setenv("ENCRYPTION_KEY", "")
	useMockDB(t)
	_, err := SaveItem(context.Background(), 2, "fake-access-token", "fake-item-1", "Test Bank")
	if err == nil || !strings.Contains(err.Error(), "encrypting access token") {
		t.Fatalf("expected encryption error, got %v", err)
	}
}

func TestSaveItemMapsDuplicateAndOtherErrors(t *testing.T) {
	t.Setenv("ENCRYPTION_KEY", fakeEncryptionKey)
	t.Run("duplicate", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`INSERT INTO finsight\.items`).WillReturnError(&pq.Error{Code: "23505"})
		if _, err := SaveItem(context.Background(), 2, "tok", "fake-item-1", "Bank"); !errors.Is(err, ErrDuplicatePlaidItem) {
			t.Fatalf("expected ErrDuplicatePlaidItem, got %v", err)
		}
	})
	t.Run("other", func(t *testing.T) {
		mock := useMockDB(t)
		boom := errors.New("boom")
		mock.ExpectQuery(`INSERT INTO finsight\.items`).WillReturnError(boom)
		_, err := SaveItem(context.Background(), 2, "tok", "fake-item-1", "Bank")
		if !errors.Is(err, boom) || errors.Is(err, ErrDuplicatePlaidItem) {
			t.Fatalf("expected wrapped generic error, got %v", err)
		}
	})
}

func TestCountItemsByUserID(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`SELECT COUNT\(\*\).* FROM finsight\.items\s+WHERE user_id`).
		WithArgs(2).
		WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(3))

	count, err := CountItemsByUserID(context.Background(), 2)
	if err != nil || count != 3 {
		t.Fatalf("expected 3, nil; got %d, %v", count, err)
	}
}

func TestCountItemsByUserIDWrapsErrors(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("boom")
	mock.ExpectQuery(`FROM finsight\.items`).WillReturnError(boom)
	if _, err := CountItemsByUserID(context.Background(), 2); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestPlaidItemExists(t *testing.T) {
	for _, want := range []bool{true, false} {
		mock := useMockDB(t)
		mock.ExpectQuery(`SELECT EXISTS\(\s*SELECT 1 FROM finsight\.items WHERE plaid_item_id`).
			WithArgs("fake-item-1").
			WillReturnRows(sqlmock.NewRows([]string{"exists"}).AddRow(want))
		got, err := PlaidItemExists(context.Background(), "fake-item-1")
		if err != nil || got != want {
			t.Fatalf("expected %v, nil; got %v, %v", want, got, err)
		}
	}
}

func TestPlaidItemExistsWrapsErrors(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("boom")
	mock.ExpectQuery(`FROM finsight\.items`).WillReturnError(boom)
	if _, err := PlaidItemExists(context.Background(), "fake-item-1"); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

var itemColumns = []string{"id", "user_id", "plaid_item_id", "plaid_access_token", "cursor", "institution_name", "created_at"}

func TestGetItemsByUserIDDecryptsAccessTokens(t *testing.T) {
	t.Setenv("ENCRYPTION_KEY", fakeEncryptionKey)
	encrypted, err := crypto.Encrypt("fake-access-token")
	if err != nil {
		t.Fatalf("Encrypt: %v", err)
	}
	created := time.Date(2025, 3, 1, 0, 0, 0, 0, time.UTC)
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.items\s+WHERE user_id`).
		WithArgs(2).
		WillReturnRows(sqlmock.NewRows(itemColumns).AddRow(9, 2, "fake-item-1", encrypted, "cursor-1", "Test Bank", created))

	items, err := GetItemsByUserID(context.Background(), 2)
	if err != nil {
		t.Fatalf("GetItemsByUserID: %v", err)
	}
	if len(items) != 1 {
		t.Fatalf("expected 1 item, got %d", len(items))
	}
	item := items[0]
	if item.ID != 9 || item.PlaidAccessToken != "fake-access-token" || item.Cursor != "cursor-1" ||
		item.InstitutionName != "Test Bank" || !item.CreatedAt.Equal(created) {
		t.Fatalf("unexpected item: %+v", item)
	}
}

func TestGetItemsByUserIDFailureModes(t *testing.T) {
	t.Setenv("ENCRYPTION_KEY", fakeEncryptionKey)
	boom := errors.New("boom")
	cases := map[string]struct {
		arrange func(mock sqlmock.Sqlmock)
		want    string
	}{
		"query fails": {
			arrange: func(mock sqlmock.Sqlmock) { mock.ExpectQuery(`FROM finsight\.items`).WillReturnError(boom) },
			want:    "querying items",
		},
		"scan fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.items`).WillReturnRows(sqlmock.NewRows(itemColumns).
					AddRow("not-a-number", 2, "p", "tok", "", "", time.Now()))
			},
			want: "scanning item",
		},
		"decrypt fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.items`).WillReturnRows(sqlmock.NewRows(itemColumns).
					AddRow(9, 2, "p", "not-valid-ciphertext", "", "", time.Now()))
			},
			want: "decrypting access token",
		},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			mock := useMockDB(t)
			testCase.arrange(mock)
			_, err := GetItemsByUserID(context.Background(), 2)
			if err == nil || !strings.Contains(err.Error(), testCase.want) {
				t.Fatalf("expected error containing %q, got %v", testCase.want, err)
			}
		})
	}
}

func TestUpdateCursor(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectExec(`UPDATE finsight\.items\s+SET cursor`).
		WithArgs("cursor-2", 9).
		WillReturnResult(sqlmock.NewResult(0, 1))
	if err := UpdateCursor(context.Background(), 9, "cursor-2"); err != nil {
		t.Fatalf("UpdateCursor: %v", err)
	}
}

func TestUpdateCursorWrapsErrors(t *testing.T) {
	mock := useMockDB(t)
	boom := errors.New("boom")
	mock.ExpectExec(`UPDATE finsight\.items`).WillReturnError(boom)
	if err := UpdateCursor(context.Background(), 9, "c"); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestDeleteItemsByUserID(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectExec(`DELETE FROM finsight\.items\s+WHERE user_id`).
		WithArgs(2).
		WillReturnResult(sqlmock.NewResult(0, 2))
	deleted, err := DeleteItemsByUserID(context.Background(), 2)
	if err != nil || deleted != 2 {
		t.Fatalf("expected 2, nil; got %d, %v", deleted, err)
	}
}

func TestDeleteItemsByUserIDFailureModes(t *testing.T) {
	boom := errors.New("boom")
	t.Run("exec fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectExec(`DELETE FROM finsight\.items`).WillReturnError(boom)
		if _, err := DeleteItemsByUserID(context.Background(), 2); !errors.Is(err, boom) {
			t.Fatalf("expected wrapped error, got %v", err)
		}
	})
	t.Run("rows affected fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectExec(`DELETE FROM finsight\.items`).WillReturnResult(sqlmock.NewErrorResult(boom))
		if _, err := DeleteItemsByUserID(context.Background(), 2); !errors.Is(err, boom) {
			t.Fatalf("expected wrapped error, got %v", err)
		}
	})
}

func TestGetItemsByUserIDSurfacesRowIterationError(t *testing.T) {
	mock := useMockDB(t)
	cause := errors.New("row boom")
	rows := sqlmock.NewRows([]string{"id", "user_id", "plaid_item_id", "plaid_access_token", "cursor", "institution_name", "created_at"}).
		AddRow(1, 2, "fake-item-1", "fake-cipher", "", "Test Bank", time.Now()).
		RowError(0, cause)
	mock.ExpectQuery(`SELECT .* FROM finsight\.items`).WithArgs(2).WillReturnRows(rows)

	items, err := GetItemsByUserID(context.Background(), 2)
	if !errors.Is(err, cause) {
		t.Fatalf("expected error wrapping row cause, got %v", err)
	}
	if !strings.Contains(err.Error(), "repository: iterate items") {
		t.Errorf("expected iterate context, got %q", err.Error())
	}
	if items != nil {
		t.Errorf("expected nil items, got %v", items)
	}
}
