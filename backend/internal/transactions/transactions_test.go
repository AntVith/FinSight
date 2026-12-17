package transactions

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/plaid"
	"github.com/AntVith/FinSight/backend/internal/plaid/plaidtest"
)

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
		_ = mockDB.Close()
	})
	return mock
}

func fakeTxn(id, accountID, date string, amount float64) map[string]any {
	return map[string]any{
		"transaction_id":    id,
		"account_id":        accountID,
		"amount":            amount,
		"iso_currency_code": "USD",
		"date":              date,
		"name":              "Test merchant",
		"merchant_name":     "Test merchant",
		"pending":           false,
		"payment_channel":   "online",
		"personal_finance_category": map[string]any{
			"primary":  "GENERAL_MERCHANDISE",
			"detailed": "GENERAL_MERCHANDISE_OTHER",
		},
	}
}

func syncPage(added, modified []any, removedIDs []string, nextCursor string, hasMore bool) map[string]any {
	removed := []any{}
	for _, id := range removedIDs {
		removed = append(removed, map[string]any{"transaction_id": id})
	}
	return map[string]any{
		"added":       added,
		"modified":    modified,
		"removed":     removed,
		"next_cursor": nextCursor,
		"has_more":    hasMore,
		"request_id":  "req-fake-1",
	}
}

// servePages replies with each page in order and records the cursor sent in each request body.
func servePages(t *testing.T, pages []map[string]any, cursors *[]string) http.HandlerFunc {
	t.Helper()
	call := 0
	return func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Cursor string `json:"cursor"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Errorf("decode request: %v", err)
		}
		*cursors = append(*cursors, body.Cursor)
		if call >= len(pages) {
			t.Errorf("unexpected extra sync request %d", call+1)
			http.Error(w, "extra", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(w).Encode(pages[call]); err != nil {
			t.Errorf("encode: %v", err)
		}
		call++
	}
}

var testItem = repository.Item{ID: 7, UserID: 3, PlaidAccessToken: "access-fake-1"}

func expectUpsert(mock sqlmock.Sqlmock, txnID string, amount float64, date time.Time, accountID any) {
	mock.ExpectExec(`INSERT INTO finsight\.transactions`).
		WithArgs(7, 3, txnID, amount, date, "Test merchant", "Test merchant",
			"GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_OTHER", false, accountID).
		WillReturnResult(sqlmock.NewResult(1, 1))
}

func TestSyncTransactions_SinglePage(t *testing.T) {
	var cursors []string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": servePages(t, []map[string]any{
			syncPage([]any{fakeTxn("txn-fake-1", "acct-fake-1", "2024-01-15", 10)}, nil, nil, "cursor-fake-2", false),
		}, &cursors),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	expectUpsert(mock, "txn-fake-1", 10, time.Date(2024, 1, 15, 0, 0, 0, 0, time.UTC), 5)
	mock.ExpectCommit()
	mock.ExpectExec(`UPDATE finsight\.items`).WithArgs("cursor-fake-2", 7).WillReturnResult(sqlmock.NewResult(0, 1))

	err := SyncTransactions(context.Background(), testItem, map[string]int{"acct-fake-1": 5})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(cursors) != 1 || cursors[0] != "" {
		t.Errorf("first request must omit cursor, got %v", cursors)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncTransactions_MultiPageCarriesCursor(t *testing.T) {
	var cursors []string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": servePages(t, []map[string]any{
			syncPage([]any{fakeTxn("txn-fake-1", "acct-fake-1", "2024-01-15", 10)}, nil, nil, "cursor-fake-2", true),
			syncPage([]any{fakeTxn("txn-fake-2", "acct-fake-1", "2024-01-16", 20)}, nil, nil, "cursor-fake-3", false),
		}, &cursors),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	expectUpsert(mock, "txn-fake-1", 10, time.Date(2024, 1, 15, 0, 0, 0, 0, time.UTC), 5)
	expectUpsert(mock, "txn-fake-2", 20, time.Date(2024, 1, 16, 0, 0, 0, 0, time.UTC), 5)
	mock.ExpectCommit()
	mock.ExpectExec(`UPDATE finsight\.items`).WithArgs("cursor-fake-3", 7).WillReturnResult(sqlmock.NewResult(0, 1))

	item := testItem
	item.Cursor = "cursor-fake-1"
	if err := SyncTransactions(context.Background(), item, map[string]int{"acct-fake-1": 5}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	want := []string{"cursor-fake-1", "cursor-fake-2"}
	if len(cursors) != 2 || cursors[0] != want[0] || cursors[1] != want[1] {
		t.Errorf("cursors sent = %v, want %v", cursors, want)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncTransactions_ModifiedAndRemoved(t *testing.T) {
	var cursors []string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": servePages(t, []map[string]any{
			syncPage(nil, []any{fakeTxn("txn-fake-1", "acct-fake-1", "2024-02-01", 30)}, []string{"txn-fake-2", "txn-fake-3"}, "cursor-fake-2", false),
		}, &cursors),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	expectUpsert(mock, "txn-fake-1", 30, time.Date(2024, 2, 1, 0, 0, 0, 0, time.UTC), 5)
	mock.ExpectCommit()
	mock.ExpectBegin()
	mock.ExpectExec(`DELETE FROM finsight\.transactions`).WithArgs("txn-fake-2").WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec(`DELETE FROM finsight\.transactions`).WithArgs("txn-fake-3").WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectCommit()
	mock.ExpectExec(`UPDATE finsight\.items`).WithArgs("cursor-fake-2", 7).WillReturnResult(sqlmock.NewResult(0, 1))

	if err := SyncTransactions(context.Background(), testItem, map[string]int{"acct-fake-1": 5}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncTransactions_RemovedOnlySkipsUpsert(t *testing.T) {
	var cursors []string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": servePages(t, []map[string]any{
			syncPage(nil, nil, []string{"txn-fake-2"}, "cursor-fake-2", false),
		}, &cursors),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	mock.ExpectExec(`DELETE FROM finsight\.transactions`).WithArgs("txn-fake-2").WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectCommit()
	mock.ExpectExec(`UPDATE finsight\.items`).WithArgs("cursor-fake-2", 7).WillReturnResult(sqlmock.NewResult(0, 1))

	if err := SyncTransactions(context.Background(), testItem, nil); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncTransactions_NoChangesOnlyUpdatesCursor(t *testing.T) {
	var cursors []string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": servePages(t, []map[string]any{
			syncPage(nil, nil, nil, "cursor-fake-2", false),
		}, &cursors),
	})
	mock := useMockDB(t)
	mock.ExpectExec(`UPDATE finsight\.items`).WithArgs("cursor-fake-2", 7).WillReturnResult(sqlmock.NewResult(0, 1))

	if err := SyncTransactions(context.Background(), testItem, nil); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncTransactions_AccountMappingMissLeavesNilAccountID(t *testing.T) {
	var cursors []string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": servePages(t, []map[string]any{
			syncPage([]any{fakeTxn("txn-fake-1", "acct-fake-unknown", "2024-01-15", 10)}, nil, nil, "cursor-fake-2", false),
		}, &cursors),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	var nilAccountID *int
	expectUpsert(mock, "txn-fake-1", 10, time.Date(2024, 1, 15, 0, 0, 0, 0, time.UTC), nilAccountID)
	mock.ExpectCommit()
	mock.ExpectExec(`UPDATE finsight\.items`).WithArgs("cursor-fake-2", 7).WillReturnResult(sqlmock.NewResult(0, 1))

	if err := SyncTransactions(context.Background(), testItem, map[string]int{"acct-fake-1": 5}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncTransactions_BadDate(t *testing.T) {
	var cursors []string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": servePages(t, []map[string]any{
			syncPage([]any{fakeTxn("txn-fake-1", "acct-fake-1", "not-a-date", 10)}, nil, nil, "cursor-fake-2", false),
		}, &cursors),
	})
	mock := useMockDB(t)

	err := SyncTransactions(context.Background(), testItem, nil)
	if err == nil || !strings.Contains(err.Error(), "error parsing date") {
		t.Fatalf("want date parse error, got %v", err)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("db must not be touched: %v", err)
	}
}

func TestSyncTransactions_UpsertError(t *testing.T) {
	var cursors []string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": servePages(t, []map[string]any{
			syncPage([]any{fakeTxn("txn-fake-1", "acct-fake-1", "2024-01-15", 10)}, nil, nil, "cursor-fake-2", false),
		}, &cursors),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.transactions`).WillReturnError(errors.New("boom"))
	mock.ExpectRollback()

	err := SyncTransactions(context.Background(), testItem, nil)
	if err == nil || !strings.Contains(err.Error(), "error upserting transactions") {
		t.Fatalf("want upsert error, got %v", err)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncTransactions_DeleteError(t *testing.T) {
	var cursors []string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": servePages(t, []map[string]any{
			syncPage(nil, nil, []string{"txn-fake-2"}, "cursor-fake-2", false),
		}, &cursors),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	mock.ExpectExec(`DELETE FROM finsight\.transactions`).WillReturnError(errors.New("boom"))
	mock.ExpectRollback()

	err := SyncTransactions(context.Background(), testItem, nil)
	if err == nil || !strings.Contains(err.Error(), "error deleting transactions") {
		t.Fatalf("want delete error, got %v", err)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncTransactions_UpdateCursorError(t *testing.T) {
	var cursors []string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": servePages(t, []map[string]any{
			syncPage(nil, nil, nil, "cursor-fake-2", false),
		}, &cursors),
	})
	mock := useMockDB(t)
	mock.ExpectExec(`UPDATE finsight\.items`).WillReturnError(errors.New("boom"))

	err := SyncTransactions(context.Background(), testItem, nil)
	if err == nil || !strings.Contains(err.Error(), "error updating cursor") {
		t.Fatalf("want cursor error, got %v", err)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncTransactions_PlaidLoginRequired(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/transactions/sync": func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte(`{"error_type":"ITEM_ERROR","error_code":"ITEM_LOGIN_REQUIRED","error_message":"fake","request_id":"req-fake-1"}`))
		},
	})
	mock := useMockDB(t)

	err := SyncTransactions(context.Background(), testItem, nil)
	if err == nil || !strings.Contains(err.Error(), "error syncing transactions") {
		t.Fatalf("want sync error, got %v", err)
	}
	details, ok := plaid.ParseError(err)
	if !ok || details.Code != "ITEM_LOGIN_REQUIRED" || !details.RequiresReconnect() {
		t.Errorf("want ITEM_LOGIN_REQUIRED parsed from wrapped error, got %+v ok=%v", details, ok)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("db must not be touched: %v", err)
	}
}
