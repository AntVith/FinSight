package api

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/lib/pq"
	"golang.org/x/crypto/bcrypt"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/internal/crypto"
)

const (
	fakeEmail         = "user@example.test"
	fakePassword      = "fake-password-123"
	fakeEncryptionKey = "abcdefghijklmnopqrstuvwxyz012345"
)

var userColumns = []string{"id", "email", "password_hash", "first_name", "last_name", "email_verified", "created_at", "updated_at"}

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

func passwordHash(t *testing.T) string {
	t.Helper()
	hashed, err := bcrypt.GenerateFromPassword([]byte(fakePassword), bcrypt.MinCost)
	if err != nil {
		t.Fatalf("hash: %v", err)
	}
	return string(hashed)
}

func userRows(t *testing.T, id int, email string) *sqlmock.Rows {
	t.Helper()
	now := time.Now()
	return sqlmock.NewRows(userColumns).AddRow(id, email, passwordHash(t), "", "", false, now, now)
}

func decodeJSON(t *testing.T, recorder *httptest.ResponseRecorder, target any) {
	t.Helper()
	if err := json.Unmarshal(recorder.Body.Bytes(), target); err != nil {
		t.Fatalf("decode %q: %v", recorder.Body.String(), err)
	}
}

// signIn logs the fake user in through the real router and returns an Authorization header map.
func signIn(t *testing.T, router http.Handler, mock sqlmock.Sqlmock, userID int, ip string) map[string]string {
	t.Helper()
	mock.ExpectQuery(`FROM finsight\.users\s+WHERE email`).WillReturnRows(userRows(t, userID, fakeEmail))
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectQuery(`FROM finsight\.users\s+WHERE email`).WillReturnRows(userRows(t, userID, fakeEmail))
	recorder := send(router, http.MethodPost, "/api/auth/login", `{"email":"`+fakeEmail+`","password":"`+fakePassword+`"}`, ip, nil)
	if recorder.Code != http.StatusOK {
		t.Fatalf("sign in failed: %d %s", recorder.Code, recorder.Body.String())
	}
	var envelope tokenResponseEnvelope
	decodeJSON(t, recorder, &envelope)
	return map[string]string{"Authorization": "Bearer " + envelope.AccessToken}
}

func TestRegisterSuccessReturnsTokensAndUser(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(21))
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(1, 1))

	recorder := send(router, http.MethodPost, "/api/auth/register", `{"email":" `+fakeEmail+` ","password":"`+fakePassword+`","first_name":"Fake","last_name":"Person","phone":"(212) 555-0100","date_of_birth":"1990-04-12","terms_accepted":true}`, "10.20.0.1", nil)
	if recorder.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d %s", recorder.Code, recorder.Body.String())
	}
	var envelope tokenResponseEnvelope
	decodeJSON(t, recorder, &envelope)
	if envelope.AccessToken == "" || envelope.RefreshToken == "" || envelope.TokenType != "Bearer" || envelope.User.ID != 21 || envelope.User.Email != fakeEmail {
		t.Fatalf("unexpected envelope: %+v", envelope)
	}
}

func TestRegisterErrorMapping(t *testing.T) {
	cases := []struct {
		name     string
		body     string
		arrange  func(mock sqlmock.Sqlmock)
		wantCode int
		wantMsg  string
	}{
		{
			name: "email already registered",
			body: `{"email":"` + fakeEmail + `","password":"` + fakePassword + `","first_name":"Fake","last_name":"Person","phone":"(212) 555-0100","date_of_birth":"1990-04-12","terms_accepted":true}`,
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(&pq.Error{Code: "23505"})
			},
			wantCode: http.StatusConflict,
			wantMsg:  "email already registered",
		},
		{
			name:     "password too short",
			body:     `{"email":"` + fakeEmail + `","password":"short","first_name":"Fake","last_name":"Person","date_of_birth":"1990-04-12","terms_accepted":true}`,
			arrange:  func(mock sqlmock.Sqlmock) {},
			wantCode: http.StatusBadRequest,
			wantMsg:  "password must be at least 10 characters",
		},
		{
			name: "database failure is hidden from the client",
			body: `{"email":"` + fakeEmail + `","password":"` + fakePassword + `","first_name":"Fake","last_name":"Person","phone":"(212) 555-0100","date_of_birth":"1990-04-12","terms_accepted":true}`,
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`INSERT INTO finsight\.users`).WillReturnError(errors.New("connection string leaked"))
			},
			wantCode: http.StatusInternalServerError,
			wantMsg:  "registration failed",
		},
	}
	for index, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			router := newTestRouter(t)
			testCase.arrange(useMockDB(t))
			recorder := send(router, http.MethodPost, "/api/auth/register", testCase.body, "10.21.0."+string(rune('1'+index)), nil)
			if recorder.Code != testCase.wantCode || errorMessage(t, recorder) != testCase.wantMsg {
				t.Fatalf("expected %d %q, got %d %s", testCase.wantCode, testCase.wantMsg, recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestLoginSuccessReturnsTokensAndProfile(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, "10.22.0.1")
	if !strings.HasPrefix(headers["Authorization"], "Bearer ") || len(headers["Authorization"]) < 20 {
		t.Fatalf("expected a bearer token, got %q", headers["Authorization"])
	}
}

func TestLoginErrorMapping(t *testing.T) {
	body := `{"email":"` + fakeEmail + `","password":"` + fakePassword + `"}`
	cases := []struct {
		name     string
		arrange  func(t *testing.T, mock sqlmock.Sqlmock)
		wantCode int
		wantMsg  string
	}{
		{
			name: "unknown user",
			arrange: func(t *testing.T, mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(sql.ErrNoRows)
			},
			wantCode: http.StatusUnauthorized,
			wantMsg:  "Invalid email or password",
		},
		{
			name: "lookup failure",
			arrange: func(t *testing.T, mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(errors.New("db down"))
			},
			wantCode: http.StatusInternalServerError,
			wantMsg:  "login failed",
		},
		{
			name: "profile reload fails",
			arrange: func(t *testing.T, mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnRows(userRows(t, 8, fakeEmail))
				mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(1, 1))
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(errors.New("db down"))
			},
			wantCode: http.StatusInternalServerError,
			wantMsg:  "could not load user profile",
		},
		{
			name: "profile reload finds nobody",
			arrange: func(t *testing.T, mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnRows(userRows(t, 8, fakeEmail))
				mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(1, 1))
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(sql.ErrNoRows)
			},
			wantCode: http.StatusInternalServerError,
			wantMsg:  "could not load user profile",
		},
		{
			name: "profile reload returns a different user",
			arrange: func(t *testing.T, mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnRows(userRows(t, 8, fakeEmail))
				mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(1, 1))
				mock.ExpectQuery(`FROM finsight\.users`).WillReturnRows(userRows(t, 99, fakeEmail))
			},
			wantCode: http.StatusInternalServerError,
			wantMsg:  "user profile mismatch",
		},
	}
	for index, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			router := newTestRouter(t)
			testCase.arrange(t, useMockDB(t))
			recorder := send(router, http.MethodPost, "/api/auth/login", body, "10.23.0."+string(rune('1'+index)), nil)
			if recorder.Code != testCase.wantCode || errorMessage(t, recorder) != testCase.wantMsg {
				t.Fatalf("expected %d %q, got %d %s", testCase.wantCode, testCase.wantMsg, recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestRefreshRotatesToken(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}).AddRow(31, 8))
	mock.ExpectBegin()
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec(`INSERT INTO finsight\.refresh_tokens`).WillReturnResult(sqlmock.NewResult(32, 1))
	mock.ExpectCommit()

	recorder := send(router, http.MethodPost, "/api/auth/refresh", `{"refresh_token":"fake-refresh-token"}`, "10.24.0.1", nil)
	if recorder.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d %s", recorder.Code, recorder.Body.String())
	}
	var pair refreshTokenPairEnvelope
	decodeJSON(t, recorder, &pair)
	if pair.AccessToken == "" || pair.RefreshToken == "" || pair.RefreshToken == "fake-refresh-token" || pair.TokenType != "Bearer" {
		t.Fatalf("unexpected refresh envelope: %+v", pair)
	}
}

func TestRefreshErrorMapping(t *testing.T) {
	t.Run("unknown token", func(t *testing.T) {
		router := newTestRouter(t)
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}))
		recorder := send(router, http.MethodPost, "/api/auth/refresh", `{"refresh_token":"fake-unknown"}`, "10.24.1.1", nil)
		if recorder.Code != http.StatusUnauthorized || errorMessage(t, recorder) != "invalid refresh token" {
			t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
		}
	})
	t.Run("database failure", func(t *testing.T) {
		router := newTestRouter(t)
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnError(errors.New("db down"))
		recorder := send(router, http.MethodPost, "/api/auth/refresh", `{"refresh_token":"fake-token"}`, "10.24.1.2", nil)
		if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "token refresh failed" {
			t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
		}
	})
}

func TestLogoutRevokesAndReturnsNoContent(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnRows(sqlmock.NewRows([]string{"id", "user_id"}).AddRow(31, 8))
	mock.ExpectExec(`UPDATE finsight\.refresh_tokens`).WithArgs(31).WillReturnResult(sqlmock.NewResult(0, 1))

	recorder := send(router, http.MethodPost, "/api/auth/logout", `{"refresh_token":"fake-refresh-token"}`, "10.25.0.1", nil)
	if recorder.Code != http.StatusNoContent || recorder.Body.Len() != 0 {
		t.Fatalf("expected empty 204, got %d %q", recorder.Code, recorder.Body.String())
	}
}

func TestLogoutDatabaseFailure(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.refresh_tokens`).WillReturnError(errors.New("db down"))
	recorder := send(router, http.MethodPost, "/api/auth/logout", `{"refresh_token":"fake-token"}`, "10.25.0.2", nil)
	if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "logout failed" {
		t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestGetTransactionsReturnsLedgerForCaller(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, "10.26.0.1")
	day := time.Date(2025, 3, 4, 0, 0, 0, 0, time.UTC)
	mock.ExpectQuery(`FROM finsight\.transactions\s+WHERE user_id`).
		WithArgs(8).
		WillReturnRows(sqlmock.NewRows([]string{"id", "item_id", "user_id", "plaid_transaction_id", "amount", "date", "name", "merchant_name", "category_primary", "category_detailed", "pending", "account_id"}).
			AddRow(1, 3, 8, "fake-txn-1", 12.5, day, "Test Merchant", "Test Merchant", "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT", false, 5))

	recorder := send(router, http.MethodGet, "/api/transactions", "", "10.26.0.1", headers)
	if recorder.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d %s", recorder.Code, recorder.Body.String())
	}
	var ledger []map[string]any
	decodeJSON(t, recorder, &ledger)
	if len(ledger) != 1 || ledger[0]["PlaidTransactionID"] != "fake-txn-1" || ledger[0]["Amount"] != 12.5 {
		t.Fatalf("unexpected ledger: %v", ledger)
	}
}

func TestGetTransactionsDatabaseFailure(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, "10.26.1.1")
	mock.ExpectQuery(`FROM finsight\.transactions`).WillReturnError(errors.New("db down"))
	recorder := send(router, http.MethodGet, "/api/transactions", "", "10.26.1.1", headers)
	if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "could not load transactions" {
		t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestGetAccountsReturnsAccountsWithoutInternalFields(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, "10.27.0.1")
	mock.ExpectQuery(`FROM finsight\.accounts a`).
		WithArgs(8).
		WillReturnRows(sqlmock.NewRows([]string{"id", "item_id", "user_id", "plaid_account_id", "institution_name", "name", "official_name", "type", "subtype", "mask", "balance_current", "balance_available", "iso_currency_code"}).
			AddRow(1, 3, 8, "fake-acct-1", "Test Bank", "Checking", "", "depository", "checking", "0000", 10.5, nil, "USD"))

	recorder := send(router, http.MethodGet, "/api/accounts", "", "10.27.0.1", headers)
	if recorder.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d %s", recorder.Code, recorder.Body.String())
	}
	var accounts []map[string]any
	decodeJSON(t, recorder, &accounts)
	if len(accounts) != 1 {
		t.Fatalf("expected 1 account, got %d", len(accounts))
	}
	account := accounts[0]
	if account["name"] != "Checking" || account["balance_current"] != 10.5 || account["balance_available"] != nil || account["institution_name"] != "Test Bank" {
		t.Fatalf("unexpected account: %v", account)
	}
	if _, leaked := account["plaid_account_id"]; leaked {
		t.Fatal("plaid account id must not be exposed")
	}
}

func TestGetAccountsDatabaseFailure(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, "10.27.1.1")
	mock.ExpectQuery(`FROM finsight\.accounts`).WillReturnError(errors.New("db down"))
	recorder := send(router, http.MethodGet, "/api/accounts", "", "10.27.1.1", headers)
	if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "could not load accounts" {
		t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestGetItemsNeverExposesAccessTokens(t *testing.T) {
	t.Setenv("ENCRYPTION_KEY", fakeEncryptionKey)
	encrypted, err := crypto.Encrypt("fake-access-token")
	if err != nil {
		t.Fatalf("Encrypt: %v", err)
	}
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, "10.28.0.1")
	linked := time.Date(2025, 3, 1, 12, 0, 0, 0, time.UTC)
	mock.ExpectQuery(`FROM finsight\.items\s+WHERE user_id`).
		WithArgs(8).
		WillReturnRows(sqlmock.NewRows([]string{"id", "user_id", "plaid_item_id", "plaid_access_token", "cursor", "institution_name", "created_at"}).
			AddRow(9, 8, "fake-item-1", encrypted, "", "Test Bank", linked))

	recorder := send(router, http.MethodGet, "/api/items", "", "10.28.0.1", headers)
	if recorder.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d %s", recorder.Code, recorder.Body.String())
	}
	var items []map[string]any
	decodeJSON(t, recorder, &items)
	if len(items) != 1 || items[0]["id"] != float64(9) || items[0]["institution_name"] != "Test Bank" || items[0]["linked_at"] != "2025-03-01T12:00:00Z" {
		t.Fatalf("unexpected items: %v", items)
	}
	if strings.Contains(recorder.Body.String(), "fake-access-token") || strings.Contains(recorder.Body.String(), "access_token") {
		t.Fatal("response must not expose access tokens")
	}
}

func TestGetItemsDatabaseFailure(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 8, "10.28.1.1")
	mock.ExpectQuery(`FROM finsight\.items`).WillReturnError(errors.New("db down"))
	recorder := send(router, http.MethodGet, "/api/items", "", "10.28.1.1", headers)
	if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "could not load linked institutions" {
		t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestGetInsightsOutcomes(t *testing.T) {
	now := time.Now()
	insightColumns := []string{"id", "user_id", "summary", "top_categories", "anomalies", "recommendations", "period_start", "period_end", "created_at", "updated_at"}
	t.Run("insight exists", func(t *testing.T) {
		router := newTestRouter(t)
		mock := useMockDB(t)
		headers := signIn(t, router, mock, 8, "10.29.0.1")
		mock.ExpectQuery(`FROM finsight\.insights`).WithArgs(8).WillReturnRows(sqlmock.NewRows(insightColumns).
			AddRow(4, 8, "Fake summary.", []byte(`[]`), []byte(`[]`), []byte(`["Save more"]`), now, now, now, now))
		recorder := send(router, http.MethodGet, "/api/insights", "", "10.29.0.1", headers)
		if recorder.Code != http.StatusOK || !strings.Contains(recorder.Body.String(), "Fake summary.") {
			t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
		}
	})
	t.Run("no insight yet", func(t *testing.T) {
		router := newTestRouter(t)
		mock := useMockDB(t)
		headers := signIn(t, router, mock, 8, "10.29.1.1")
		mock.ExpectQuery(`FROM finsight\.insights`).WillReturnRows(sqlmock.NewRows(insightColumns))
		recorder := send(router, http.MethodGet, "/api/insights", "", "10.29.1.1", headers)
		var payload map[string]string
		decodeJSON(t, recorder, &payload)
		if recorder.Code != http.StatusOK || payload["status"] != "no insights yet" {
			t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
		}
	})
	t.Run("database failure", func(t *testing.T) {
		router := newTestRouter(t)
		mock := useMockDB(t)
		headers := signIn(t, router, mock, 8, "10.29.2.1")
		mock.ExpectQuery(`FROM finsight\.insights`).WillReturnError(errors.New("db down"))
		recorder := send(router, http.MethodGet, "/api/insights", "", "10.29.2.1", headers)
		if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "could not load insights" {
			t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
		}
	})
}

func TestSyncRejectsBeforeCallingPlaid(t *testing.T) {
	t.Setenv("ENCRYPTION_KEY", fakeEncryptionKey)
	t.Run("no linked items", func(t *testing.T) {
		router := newTestRouter(t)
		mock := useMockDB(t)
		headers := signIn(t, router, mock, 801, "10.30.0.1")
		mock.ExpectQuery(`FROM finsight\.items`).WillReturnRows(sqlmock.NewRows([]string{"id", "user_id", "plaid_item_id", "plaid_access_token", "cursor", "institution_name", "created_at"}))
		recorder := send(router, http.MethodPost, "/api/transactions/sync", "", "10.30.0.1", headers)
		if recorder.Code != http.StatusBadRequest || errorMessage(t, recorder) != "no linked accounts found" {
			t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
		}
	})
	t.Run("item lookup fails", func(t *testing.T) {
		router := newTestRouter(t)
		mock := useMockDB(t)
		headers := signIn(t, router, mock, 802, "10.30.1.1")
		mock.ExpectQuery(`FROM finsight\.items`).WillReturnError(errors.New("db down"))
		recorder := send(router, http.MethodPost, "/api/transactions/sync", "", "10.30.1.1", headers)
		if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "could not sync transactions" {
			t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
		}
	})
	t.Run("stored token cannot be decrypted", func(t *testing.T) {
		router := newTestRouter(t)
		mock := useMockDB(t)
		headers := signIn(t, router, mock, 803, "10.30.2.1")
		mock.ExpectQuery(`FROM finsight\.items`).WillReturnRows(sqlmock.NewRows([]string{"id", "user_id", "plaid_item_id", "plaid_access_token", "cursor", "institution_name", "created_at"}).
			AddRow(9, 803, "fake-item-1", "not-valid-ciphertext", "", "Test Bank", time.Now()))
		recorder := send(router, http.MethodPost, "/api/transactions/sync", "", "10.30.2.1", headers)
		if recorder.Code != http.StatusInternalServerError || !strings.Contains(errorMessage(t, recorder), "could not be decrypted") {
			t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
		}
	})
}

func TestLinkRoutesRefuseTheDemoAccount(t *testing.T) {
	original := configuredDemoMailbox
	configuredDemoMailbox = "demo@example.test"
	t.Cleanup(func() { configuredDemoMailbox = original })

	for index, route := range []struct{ method, path, body string }{
		{http.MethodGet, "/api/link/token", ""},
		{http.MethodPost, "/api/link/exchange", `{"public_token":"fake-public-token"}`},
	} {
		t.Run(route.path, func(t *testing.T) {
			router := newTestRouter(t)
			mock := useMockDB(t)
			ip := "10.31.0." + string(rune('1'+index))
			// Distinct user ids keep the per-user link rate limiter from leaking between cases.
			headers := signIn(t, router, mock, 810+index, ip)
			mock.ExpectQuery(`FROM finsight\.users\s+WHERE id`).WithArgs(810 + index).WillReturnRows(userRows(t, 810+index, "Demo@Example.test"))
			recorder := send(router, route.method, route.path, route.body, ip, headers)
			if recorder.Code != http.StatusForbidden || errorMessage(t, recorder) != "demo account cannot link additional banks" {
				t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestLinkRoutesReportDemoPolicyLookupFailure(t *testing.T) {
	original := configuredDemoMailbox
	configuredDemoMailbox = "demo@example.test"
	t.Cleanup(func() { configuredDemoMailbox = original })

	for index, route := range []struct{ method, path string }{
		{http.MethodGet, "/api/link/token"},
		{http.MethodPost, "/api/link/exchange"},
	} {
		t.Run(route.path, func(t *testing.T) {
			router := newTestRouter(t)
			mock := useMockDB(t)
			ip := "10.31.1." + string(rune('1'+index))
			headers := signIn(t, router, mock, 820+index, ip)
			mock.ExpectQuery(`FROM finsight\.users\s+WHERE id`).WillReturnError(errors.New("db down"))
			recorder := send(router, route.method, route.path, "{}", ip, headers)
			if recorder.Code != http.StatusInternalServerError || errorMessage(t, recorder) != "could not verify account policy" {
				t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestIsConfiguredDemoUserOutcomes(t *testing.T) {
	original := configuredDemoMailbox
	configuredDemoMailbox = "demo@example.test"
	t.Cleanup(func() { configuredDemoMailbox = original })

	cases := []struct {
		name    string
		arrange func(t *testing.T, mock sqlmock.Sqlmock)
		want    bool
		wantErr bool
	}{
		{"matching mailbox", func(t *testing.T, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(`FROM finsight\.users`).WillReturnRows(userRows(t, 8, "DEMO@example.test"))
		}, true, false},
		{"other mailbox", func(t *testing.T, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(`FROM finsight\.users`).WillReturnRows(userRows(t, 8, fakeEmail))
		}, false, false},
		{"missing user", func(t *testing.T, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(sql.ErrNoRows)
		}, false, false},
		{"lookup error", func(t *testing.T, mock sqlmock.Sqlmock) {
			mock.ExpectQuery(`FROM finsight\.users`).WillReturnError(errors.New("db down"))
		}, false, true},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			testCase.arrange(t, useMockDB(t))
			got, err := isConfiguredDemoUser(t.Context(), 8)
			if got != testCase.want || (err != nil) != testCase.wantErr {
				t.Fatalf("expected %v (err=%v), got %v, %v", testCase.want, testCase.wantErr, got, err)
			}
		})
	}
}

func TestExchangeRejectsBeforeCallingPlaid(t *testing.T) {
	original := configuredDemoMailbox
	configuredDemoMailbox = ""
	t.Cleanup(func() { configuredDemoMailbox = original })

	cases := []struct {
		name     string
		body     string
		arrange  func(mock sqlmock.Sqlmock)
		wantCode int
		wantMsg  string
	}{
		{"count fails", `{"public_token":"fake-public-token"}`, func(mock sqlmock.Sqlmock) {
			mock.ExpectQuery(`SELECT COUNT`).WillReturnError(errors.New("db down"))
		}, http.StatusInternalServerError, "could not link bank"},
		{"limit reached", `{"public_token":"fake-public-token"}`, func(mock sqlmock.Sqlmock) {
			mock.ExpectQuery(`SELECT COUNT`).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(3))
		}, http.StatusConflict, "linked account limit reached"},
		{"malformed body", `{`, func(mock sqlmock.Sqlmock) {
			mock.ExpectQuery(`SELECT COUNT`).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(0))
		}, http.StatusBadRequest, "invalid request body"},
		{"missing public token", `{}`, func(mock sqlmock.Sqlmock) {
			mock.ExpectQuery(`SELECT COUNT`).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(0))
		}, http.StatusBadRequest, "public_token is required"},
	}
	for index, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			router := newTestRouter(t)
			mock := useMockDB(t)
			ip := "10.32.0." + string(rune('1'+index))
			headers := signIn(t, router, mock, 830+index, ip)
			testCase.arrange(mock)
			recorder := send(router, http.MethodPost, "/api/link/exchange", testCase.body, ip, headers)
			if recorder.Code != testCase.wantCode || errorMessage(t, recorder) != testCase.wantMsg {
				t.Fatalf("expected %d %q, got %d %s", testCase.wantCode, testCase.wantMsg, recorder.Code, recorder.Body.String())
			}
		})
	}
}
