package accounts

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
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

func accountsHandler(t *testing.T, body map[string]any) http.HandlerFunc {
	t.Helper()
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(w).Encode(body); err != nil {
			t.Errorf("encode fake response: %v", err)
		}
	}
}

func fakeAccount(id string, available, current any) map[string]any {
	return map[string]any{
		"account_id":    id,
		"name":          "Test checking",
		"official_name": "Test official checking",
		"mask":          "0000",
		"type":          "depository",
		"subtype":       "checking",
		"balances": map[string]any{
			"available":         available,
			"current":           current,
			"iso_currency_code": "USD",
		},
	}
}

var testItem = repository.Item{ID: 7, UserID: 3, PlaidAccessToken: "access-fake-1"}

func TestSyncAccounts_PlaidError(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/accounts/get": func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte(`{"error_type":"ITEM_ERROR","error_code":"ITEM_LOGIN_REQUIRED","error_message":"fake","request_id":"req-fake-1"}`))
		},
	})
	mock := useMockDB(t)

	idMap, err := SyncAccounts(context.Background(), testItem)
	if err == nil || !strings.Contains(err.Error(), "sync accounts: fetch from plaid") {
		t.Fatalf("want wrapped fetch error, got %v", err)
	}
	if idMap != nil {
		t.Errorf("want nil map, got %v", idMap)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("db must not be touched: %v", err)
	}
}

func TestSyncAccounts_EmptyAccountsSkipsDB(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/accounts/get": accountsHandler(t, map[string]any{"accounts": []any{}, "request_id": "req-fake-1"}),
	})
	mock := useMockDB(t)

	idMap, err := SyncAccounts(context.Background(), testItem)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if idMap == nil || len(idMap) != 0 {
		t.Errorf("want empty non-nil map, got %v", idMap)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("db must not be touched: %v", err)
	}
}

func TestSyncAccounts_SuccessWithBalances(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/accounts/get": accountsHandler(t, map[string]any{
			"accounts":   []any{fakeAccount("acct-fake-1", 100, 200)},
			"request_id": "req-fake-1",
		}),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.accounts`).
		WithArgs(7, 3, "acct-fake-1", "Test checking", "Test official checking",
			"depository", "checking", "0000", 200.0, 100.0, "USD").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()
	mock.ExpectQuery(`SELECT .* FROM finsight\.accounts`).
		WithArgs(7).
		WillReturnRows(sqlmock.NewRows([]string{"plaid_account_id", "id"}).AddRow("acct-fake-1", 42))

	idMap, err := SyncAccounts(context.Background(), testItem)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(idMap) != 1 || idMap["acct-fake-1"] != 42 {
		t.Errorf("unexpected id map: %v", idMap)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncAccounts_SuccessWithoutBalances(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/accounts/get": accountsHandler(t, map[string]any{
			"accounts":   []any{fakeAccount("acct-fake-1", nil, nil)},
			"request_id": "req-fake-1",
		}),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	var nilFloat *float64
	mock.ExpectExec(`INSERT INTO finsight\.accounts`).
		WithArgs(7, 3, "acct-fake-1", "Test checking", "Test official checking",
			"depository", "checking", "0000", nilFloat, nilFloat, "USD").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()
	mock.ExpectQuery(`SELECT .* FROM finsight\.accounts`).
		WithArgs(7).
		WillReturnRows(sqlmock.NewRows([]string{"plaid_account_id", "id"}).AddRow("acct-fake-1", 42))

	idMap, err := SyncAccounts(context.Background(), testItem)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if idMap["acct-fake-1"] != 42 {
		t.Errorf("unexpected id map: %v", idMap)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncAccounts_UpsertError(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/accounts/get": accountsHandler(t, map[string]any{
			"accounts":   []any{fakeAccount("acct-fake-1", 100, 200)},
			"request_id": "req-fake-1",
		}),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.accounts`).WillReturnError(errors.New("boom"))
	mock.ExpectRollback()

	idMap, err := SyncAccounts(context.Background(), testItem)
	if err == nil || !strings.Contains(err.Error(), "sync accounts: upsert") {
		t.Fatalf("want wrapped upsert error, got %v", err)
	}
	if idMap != nil {
		t.Errorf("want nil map, got %v", idMap)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}

func TestSyncAccounts_IDMapError(t *testing.T) {
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/accounts/get": accountsHandler(t, map[string]any{
			"accounts":   []any{fakeAccount("acct-fake-1", 100, 200)},
			"request_id": "req-fake-1",
		}),
	})
	mock := useMockDB(t)
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.accounts`).WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()
	mock.ExpectQuery(`SELECT .* FROM finsight\.accounts`).WillReturnError(errors.New("boom"))

	idMap, err := SyncAccounts(context.Background(), testItem)
	if err == nil || !strings.Contains(err.Error(), "sync accounts: build id map") {
		t.Fatalf("want wrapped id map error, got %v", err)
	}
	if idMap != nil {
		t.Errorf("want nil map, got %v", idMap)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Error(err)
	}
}
