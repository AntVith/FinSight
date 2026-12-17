package api

import (
	"bytes"
	"database/sql/driver"
	"errors"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/lib/pq"

	"github.com/AntVith/FinSight/backend/internal/auth"
	"github.com/AntVith/FinSight/backend/internal/crypto"
	"github.com/AntVith/FinSight/backend/internal/plaid/plaidtest"
)

const (
	fakeAccessToken   = "access-fake-1"
	fakeLoginRequired = `{"error_type":"ITEM_ERROR","error_code":"ITEM_LOGIN_REQUIRED","error_message":"login changed","display_message":null,"request_id":"req-fake-1"}`
	fakeServerError   = `{"error_type":"API_ERROR","error_code":"INTERNAL_SERVER_ERROR","error_message":"boom","display_message":null,"request_id":"req-fake-2"}`
	fakeItemEnvelope  = `"item":{"item_id":"item-fake-1","webhook":null,"error":null,"available_products":[],"billed_products":[],"consent_expiration_time":null,"update_type":"background"},"request_id":"req-fake-3"`
	oneFakeAccount    = `{"accounts":[{"account_id":"acct-fake-1","balances":{"available":null,"current":10,"limit":null},"mask":"0000","name":"Fake Checking","official_name":null,"type":"depository","subtype":"checking"}],` + fakeItemEnvelope + `}`
	noFakeAccounts    = `{"accounts":[],` + fakeItemEnvelope + `}`
)

var (
	itemRowColumns = []string{"id", "user_id", "plaid_item_id", "plaid_access_token", "cursor", "institution_name", "created_at"}
	txnRowColumns  = []string{"id", "item_id", "user_id", "plaid_transaction_id", "amount", "date", "name", "merchant_name", "category_primary", "category_detailed", "pending", "account_id"}
)

func plaidJSON(status int, body string) http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_, _ = w.Write([]byte(body))
	}
}

// lockedBuffer lets the background insight goroutine log while the test reads.
type lockedBuffer struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (b *lockedBuffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.Write(p)
}

func (b *lockedBuffer) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.String()
}

// captureHandlerLogs redirects the standard logger and fails the test if a token leaks into it.
func captureHandlerLogs(t *testing.T) *lockedBuffer {
	t.Helper()
	logs := &lockedBuffer{}
	log.SetOutput(logs)
	t.Cleanup(func() {
		log.SetOutput(os.Stderr)
		if strings.Contains(logs.String(), fakeAccessToken) {
			t.Errorf("log output leaked an access token: %q", logs.String())
		}
	})
	return logs
}

// blockClaude guarantees the background insight goroutine can never reach the Claude API.
func blockClaude(t *testing.T) {
	t.Helper()
	t.Setenv("CLAUDE_API_KEY", "")
	previous := http.DefaultTransport
	http.DefaultTransport = plaidtest.GuardTransport(t)
	t.Cleanup(func() { http.DefaultTransport = previous })
}

// callAs invokes a handler directly as the given authenticated user.
func callAs(handler http.HandlerFunc, userID int, body string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	request = request.WithContext(auth.WithAuthenticatedUser(request.Context(), userID))
	recorder := httptest.NewRecorder()
	handler(recorder, request)
	return recorder
}

func noDemoMailbox(t *testing.T) {
	t.Helper()
	original := configuredDemoMailbox
	configuredDemoMailbox = ""
	t.Cleanup(func() { configuredDemoMailbox = original })
}

func expectCount(mock sqlmock.Sqlmock, count int) {
	mock.ExpectQuery(`SELECT COUNT`).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(count))
}

func expectGate(t *testing.T, userID int, wantBlocked bool) {
	t.Helper()
	blocked, _ := transactionSyncGate.Remaining("sync:" + strconv.Itoa(userID))
	if blocked != wantBlocked {
		t.Fatalf("expected sync gate blocked=%v, got %v", wantBlocked, blocked)
	}
}

func assertResponse(t *testing.T, recorder *httptest.ResponseRecorder, code int, message string) {
	t.Helper()
	if recorder.Code != code || errorMessage(t, recorder) != message {
		t.Fatalf("expected %d %q, got %d %s", code, message, recorder.Code, recorder.Body.String())
	}
}

// storedTokenMatcher captures the encrypted token handed to the insert so the test can decrypt it.
type storedTokenMatcher struct{ captured *string }

func (m *storedTokenMatcher) Match(value driver.Value) bool {
	text, ok := value.(string)
	if ok {
		*m.captured = text
	}
	return ok
}

func TestCreateLinkTokenHandler(t *testing.T) {
	noDemoMailbox(t)
	t.Run("returns the link token", func(t *testing.T) {
		plaidtest.New(t, map[string]http.HandlerFunc{
			"/link/token/create": plaidJSON(200, `{"link_token":"link-fake-1","expiration":"2030-01-01T00:00:00Z","request_id":"req-fake-4"}`),
		})
		captureHandlerLogs(t)
		recorder := callAs(createLinkTokenHandler, 9101, "")
		var payload map[string]string
		decodeJSON(t, recorder, &payload)
		if recorder.Code != http.StatusOK || payload["link_token"] != "link-fake-1" {
			t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
		}
		if contentType := recorder.Header().Get("Content-Type"); contentType != "application/json" {
			t.Fatalf("unexpected content type %q", contentType)
		}
	})
	for name, plaidBody := range map[string]string{"plaid item error": fakeLoginRequired, "plaid server error": fakeServerError} {
		t.Run(name, func(t *testing.T) {
			plaidtest.New(t, map[string]http.HandlerFunc{"/link/token/create": plaidJSON(400, plaidBody)})
			logs := captureHandlerLogs(t)
			recorder := callAs(createLinkTokenHandler, 9102, "")
			assertResponse(t, recorder, http.StatusInternalServerError, "could not create link token")
			if !strings.Contains(logs.String(), "create link token") {
				t.Fatalf("expected the failure to be logged, got %q", logs.String())
			}
		})
	}
}

func TestExchangeTokenHandlerSuccessStoresEncryptedItem(t *testing.T) {
	noDemoMailbox(t)
	t.Setenv("ENCRYPTION_KEY", fakeEncryptionKey)
	var exchanged string
	plaidtest.New(t, map[string]http.HandlerFunc{
		"/item/public_token/exchange": func(w http.ResponseWriter, r *http.Request) {
			raw, _ := io.ReadAll(r.Body)
			exchanged = string(raw)
			plaidJSON(200, `{"access_token":"access-fake-1","item_id":"item-fake-1","request_id":"req-fake-5"}`)(w, r)
		},
		"/accounts/get": plaidJSON(200, oneFakeAccount),
	})
	captureHandlerLogs(t)
	mock := useMockDB(t)

	var stored string
	expectCount(mock, 1)
	mock.ExpectQuery(`SELECT EXISTS`).WithArgs("item-fake-1").WillReturnRows(sqlmock.NewRows([]string{"exists"}).AddRow(false))
	mock.ExpectQuery(`INSERT INTO finsight\.items`).
		WithArgs(9111, "item-fake-1", &storedTokenMatcher{&stored}, "Fake Bank").
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(42))
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.accounts`).
		WithArgs(42, 9111, "acct-fake-1", "Fake Checking", "", "depository", "checking", "0000", 10.0, nil, "").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()
	mock.ExpectQuery(`FROM finsight\.accounts`).WithArgs(42).WillReturnRows(sqlmock.NewRows([]string{"plaid_account_id", "id"}).AddRow("acct-fake-1", 7))

	recorder := callAs(exchangeTokenHandler, 9111, `{"public_token":"public-fake-1","institution_name":"Fake Bank"}`)
	var payload map[string]string
	decodeJSON(t, recorder, &payload)
	if recorder.Code != http.StatusOK || payload["status"] != "success" {
		t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
	}
	if !strings.Contains(exchanged, "public-fake-1") {
		t.Fatalf("plaid did not receive the public token: %q", exchanged)
	}
	if stored == "" || stored == fakeAccessToken {
		t.Fatalf("access token must be stored encrypted, got %q", stored)
	}
	decrypted, err := crypto.Decrypt(stored)
	if err != nil || decrypted != fakeAccessToken {
		t.Fatalf("stored value does not decrypt to the access token: %v", err)
	}
}

func TestExchangeTokenHandlerFailures(t *testing.T) {
	noDemoMailbox(t)
	t.Setenv("ENCRYPTION_KEY", fakeEncryptionKey)
	exchangeOK := plaidJSON(200, `{"access_token":"access-fake-1","item_id":"item-fake-1","request_id":"req-fake-5"}`)
	body := `{"public_token":"public-fake-1","institution_name":"Fake Bank"}`

	cases := []struct {
		name     string
		routes   map[string]http.HandlerFunc
		arrange  func(mock sqlmock.Sqlmock)
		wantCode int
		wantMsg  string
	}{
		{"plaid exchange error", map[string]http.HandlerFunc{"/item/public_token/exchange": plaidJSON(400, fakeServerError)},
			func(mock sqlmock.Sqlmock) { expectCount(mock, 0) },
			http.StatusInternalServerError, "could not link bank"},
		{"item existence check fails", map[string]http.HandlerFunc{"/item/public_token/exchange": exchangeOK},
			func(mock sqlmock.Sqlmock) {
				expectCount(mock, 0)
				mock.ExpectQuery(`SELECT EXISTS`).WillReturnError(errors.New("db down"))
			},
			http.StatusInternalServerError, "could not link bank"},
		{"already linked", map[string]http.HandlerFunc{"/item/public_token/exchange": exchangeOK},
			func(mock sqlmock.Sqlmock) {
				expectCount(mock, 0)
				mock.ExpectQuery(`SELECT EXISTS`).WillReturnRows(sqlmock.NewRows([]string{"exists"}).AddRow(true))
			},
			http.StatusConflict, "institution already linked"},
		{"duplicate on insert", map[string]http.HandlerFunc{"/item/public_token/exchange": exchangeOK},
			func(mock sqlmock.Sqlmock) {
				expectCount(mock, 0)
				mock.ExpectQuery(`SELECT EXISTS`).WillReturnRows(sqlmock.NewRows([]string{"exists"}).AddRow(false))
				mock.ExpectQuery(`INSERT INTO finsight\.items`).WillReturnError(&pq.Error{Code: "23505"})
			},
			http.StatusConflict, "institution already linked"},
		{"create fails", map[string]http.HandlerFunc{"/item/public_token/exchange": exchangeOK},
			func(mock sqlmock.Sqlmock) {
				expectCount(mock, 0)
				mock.ExpectQuery(`SELECT EXISTS`).WillReturnRows(sqlmock.NewRows([]string{"exists"}).AddRow(false))
				mock.ExpectQuery(`INSERT INTO finsight\.items`).WillReturnError(errors.New("db down"))
			},
			http.StatusInternalServerError, "could not link bank"},
		{"account sync fails after linking", map[string]http.HandlerFunc{
			"/item/public_token/exchange": exchangeOK,
			"/accounts/get":               plaidJSON(400, fakeServerError),
		},
			func(mock sqlmock.Sqlmock) {
				expectCount(mock, 0)
				mock.ExpectQuery(`SELECT EXISTS`).WillReturnRows(sqlmock.NewRows([]string{"exists"}).AddRow(false))
				mock.ExpectQuery(`INSERT INTO finsight\.items`).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(43))
			},
			http.StatusInternalServerError, "linked bank but could not sync accounts"},
	}
	for index, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			plaidtest.New(t, testCase.routes)
			logs := captureHandlerLogs(t)
			mock := useMockDB(t)
			testCase.arrange(mock)
			recorder := callAs(exchangeTokenHandler, 9120+index, body)
			assertResponse(t, recorder, testCase.wantCode, testCase.wantMsg)
			if testCase.wantCode == http.StatusInternalServerError && logs.String() == "" {
				t.Fatal("expected the failure to be logged")
			}
		})
	}
}

// syncFixture wires a fake Plaid, a mock DB and the Claude guard for a sync test.
func syncFixture(t *testing.T, routes map[string]http.HandlerFunc) (sqlmock.Sqlmock, *lockedBuffer) {
	t.Helper()
	noDemoMailbox(t)
	t.Setenv("ENCRYPTION_KEY", fakeEncryptionKey)
	blockClaude(t)
	plaidtest.New(t, routes)
	logs := captureHandlerLogs(t)
	return useMockDB(t), logs
}

func expectItem(t *testing.T, mock sqlmock.Sqlmock, userID int) {
	t.Helper()
	encrypted, err := crypto.Encrypt(fakeAccessToken)
	if err != nil {
		t.Fatalf("encrypt: %v", err)
	}
	mock.ExpectQuery(`FROM finsight\.items`).WithArgs(userID).WillReturnRows(
		sqlmock.NewRows(itemRowColumns).AddRow(5, userID, "item-fake-1", encrypted, "", "Fake Bank", time.Now()))
}

func clearGateOnCleanup(t *testing.T, userID int) {
	t.Helper()
	t.Cleanup(func() { transactionSyncGate.Clear("sync:" + strconv.Itoa(userID)) })
}

func TestSyncTransactionsHandlerSuccess(t *testing.T) {
	const userID = 9201
	clearGateOnCleanup(t, userID)
	var accountTokens, cursors []string
	mock, logs := syncFixture(t, map[string]http.HandlerFunc{
		"/accounts/get": func(w http.ResponseWriter, r *http.Request) {
			raw, _ := io.ReadAll(r.Body)
			accountTokens = append(accountTokens, string(raw))
			plaidJSON(200, oneFakeAccount)(w, r)
		},
		"/transactions/sync": func(w http.ResponseWriter, r *http.Request) {
			raw, _ := io.ReadAll(r.Body)
			request := string(raw)
			if !strings.Contains(request, fakeAccessToken) {
				t.Errorf("plaid did not receive the decrypted token")
			}
			if strings.Contains(request, `"cursor":"cur-1"`) {
				cursors = append(cursors, "cur-1")
				plaidJSON(200, `{"accounts":[],"added":[],"modified":[],"removed":[{"transaction_id":"txn-fake-old"}],"next_cursor":"cur-2","has_more":false,"transactions_update_status":"HISTORICAL_UPDATE_COMPLETE","request_id":"req-fake-7"}`)(w, r)
				return
			}
			cursors = append(cursors, "")
			plaidJSON(200, `{"accounts":[],"added":[{"account_id":"acct-fake-1","amount":12.5,"iso_currency_code":"USD","date":"2026-01-15","name":"Fake Coffee","merchant_name":"Fake Cafe","pending":false,"transaction_id":"txn-fake-1","payment_channel":"in store","personal_finance_category":{"primary":"FOOD_AND_DRINK","detailed":"FOOD_AND_DRINK_COFFEE","confidence_level":"HIGH"}}],"modified":[],"removed":[],"next_cursor":"cur-1","has_more":true,"transactions_update_status":"HISTORICAL_UPDATE_COMPLETE","request_id":"req-fake-6"}`)(w, r)
		},
	})

	expectItem(t, mock, userID)
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.accounts`).WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()
	mock.ExpectQuery(`FROM finsight\.accounts`).WithArgs(5).WillReturnRows(sqlmock.NewRows([]string{"plaid_account_id", "id"}).AddRow("acct-fake-1", 7))
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.transactions`).
		WithArgs(5, userID, "txn-fake-1", 12.5, sqlmock.AnyArg(), "Fake Coffee", "Fake Cafe", "FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE", false, 7).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()
	mock.ExpectBegin()
	mock.ExpectExec(`DELETE FROM finsight\.transactions`).WithArgs("txn-fake-old").WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectCommit()
	mock.ExpectExec(`UPDATE finsight\.items`).WithArgs("cur-2", 5).WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectQuery(`FROM finsight\.transactions`).WithArgs(userID).WillReturnRows(
		sqlmock.NewRows(txnRowColumns).AddRow(1, 5, userID, "txn-fake-1", 12.5, time.Now(), "Fake Coffee", "Fake Cafe", "FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE", false, 7))
	// The insight run loads current and prior month spend before calling the model.
	for range 2 {
		mock.ExpectQuery(`FROM finsight\.transactions`).
			WillReturnRows(sqlmock.NewRows([]string{"category", "sum", "count"}))
	}

	recorder := callAs(syncTransactionsHandler, userID, "")
	var payload map[string]string
	decodeJSON(t, recorder, &payload)
	if recorder.Code != http.StatusAccepted || payload["status"] != "sync accepted, insights regenerating" {
		t.Fatalf("unexpected response: %d %s", recorder.Code, recorder.Body.String())
	}
	if len(cursors) != 2 {
		t.Fatalf("expected the handler to page through plaid, saw %v", cursors)
	}
	expectGate(t, userID, true)

	// The insight goroutine must fail fast on the missing key without touching the network.
	want := "background insight generation failed for user " + strconv.Itoa(userID)
	deadline := time.Now().Add(5 * time.Second)
	for !strings.Contains(logs.String(), want) {
		if time.Now().After(deadline) {
			t.Fatalf("background insight goroutine did not finish; logs: %q", logs.String())
		}
		time.Sleep(5 * time.Millisecond)
	}
	if !strings.Contains(logs.String(), "CLAUDE_API_KEY is not set") {
		t.Fatalf("expected the missing-key failure, got %q", logs.String())
	}
}

func TestSyncTransactionsHandlerFailures(t *testing.T) {
	const reconnectBody = "bank connection needs to be linked again"
	cases := []struct {
		name      string
		routes    map[string]http.HandlerFunc
		arrange   func(t *testing.T, mock sqlmock.Sqlmock, userID int)
		wantCode  int
		wantMsg   string
		wantRetry string
	}{
		{"reconnect required on accounts", map[string]http.HandlerFunc{"/accounts/get": plaidJSON(400, fakeLoginRequired)},
			func(t *testing.T, mock sqlmock.Sqlmock, userID int) { expectItem(t, mock, userID) },
			http.StatusConflict, reconnectBody, reconnectRequiredCode},
		{"generic plaid error on accounts", map[string]http.HandlerFunc{"/accounts/get": plaidJSON(500, fakeServerError)},
			func(t *testing.T, mock sqlmock.Sqlmock, userID int) { expectItem(t, mock, userID) },
			http.StatusInternalServerError, "could not sync accounts", ""},
		{"account upsert fails", map[string]http.HandlerFunc{"/accounts/get": plaidJSON(200, oneFakeAccount)},
			func(t *testing.T, mock sqlmock.Sqlmock, userID int) {
				expectItem(t, mock, userID)
				mock.ExpectBegin().WillReturnError(errors.New("db down"))
			},
			http.StatusInternalServerError, "could not sync accounts", ""},
		{"reconnect required on transactions", map[string]http.HandlerFunc{
			"/accounts/get":      plaidJSON(200, noFakeAccounts),
			"/transactions/sync": plaidJSON(400, fakeLoginRequired),
		},
			func(t *testing.T, mock sqlmock.Sqlmock, userID int) { expectItem(t, mock, userID) },
			http.StatusConflict, reconnectBody, reconnectRequiredCode},
		{"generic plaid error on transactions", map[string]http.HandlerFunc{
			"/accounts/get":      plaidJSON(200, noFakeAccounts),
			"/transactions/sync": plaidJSON(500, fakeServerError),
		},
			func(t *testing.T, mock sqlmock.Sqlmock, userID int) { expectItem(t, mock, userID) },
			http.StatusInternalServerError, "could not sync transactions", ""},
		{"cursor update fails", map[string]http.HandlerFunc{
			"/accounts/get":      plaidJSON(200, noFakeAccounts),
			"/transactions/sync": plaidJSON(200, `{"accounts":[],"added":[],"modified":[],"removed":[],"next_cursor":"cur-9","has_more":false,"transactions_update_status":"HISTORICAL_UPDATE_COMPLETE","request_id":"req-fake-8"}`),
		},
			func(t *testing.T, mock sqlmock.Sqlmock, userID int) {
				expectItem(t, mock, userID)
				mock.ExpectExec(`UPDATE finsight\.items`).WillReturnError(errors.New("db down"))
			},
			http.StatusInternalServerError, "could not sync transactions", ""},
		{"ledger reload fails", map[string]http.HandlerFunc{
			"/accounts/get":      plaidJSON(200, noFakeAccounts),
			"/transactions/sync": plaidJSON(200, `{"accounts":[],"added":[],"modified":[],"removed":[],"next_cursor":"cur-9","has_more":false,"transactions_update_status":"HISTORICAL_UPDATE_COMPLETE","request_id":"req-fake-8"}`),
		},
			func(t *testing.T, mock sqlmock.Sqlmock, userID int) {
				expectItem(t, mock, userID)
				mock.ExpectExec(`UPDATE finsight\.items`).WillReturnResult(sqlmock.NewResult(0, 1))
				mock.ExpectQuery(`FROM finsight\.transactions`).WillReturnError(errors.New("db down"))
			},
			http.StatusInternalServerError, "could not sync transactions", ""},
		{"stored token cannot be decrypted", nil,
			func(t *testing.T, mock sqlmock.Sqlmock, userID int) {
				mock.ExpectQuery(`FROM finsight\.items`).WillReturnRows(
					sqlmock.NewRows(itemRowColumns).AddRow(5, userID, "item-fake-1", "not-valid-ciphertext", "", "Fake Bank", time.Now()))
			},
			http.StatusInternalServerError, "linked bank tokens could not be decrypted; re-link the bank or re-run seeddemo --force-relink", ""},
	}
	for index, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			userID := 9210 + index
			clearGateOnCleanup(t, userID)
			mock, logs := syncFixture(t, testCase.routes)
			testCase.arrange(t, mock, userID)

			recorder := callAs(syncTransactionsHandler, userID, "")
			assertResponse(t, recorder, testCase.wantCode, testCase.wantMsg)
			if testCase.wantRetry != "" {
				var payload map[string]string
				decodeJSON(t, recorder, &payload)
				if payload["code"] != testCase.wantRetry {
					t.Fatalf("expected code %q, got %q", testCase.wantRetry, payload["code"])
				}
			}
			if logs.String() == "" {
				t.Fatal("expected the failure to be logged")
			}
			expectGate(t, userID, false)
		})
	}
}

func TestSyncTransactionsHandlerCooldown(t *testing.T) {
	const userID = 9230
	clearGateOnCleanup(t, userID)
	// No DB or Plaid expectations: a blocked request must stop before either.
	mock := useMockDB(t)
	transactionSyncGate.Mark("sync:" + strconv.Itoa(userID))

	recorder := callAs(syncTransactionsHandler, userID, "")
	assertResponse(t, recorder, http.StatusTooManyRequests, "sync cooldown active; try again later")
	retryAfter, err := strconv.Atoi(recorder.Header().Get("Retry-After"))
	if err != nil || retryAfter < 1 || retryAfter > 3600 {
		t.Fatalf("unexpected Retry-After %q", recorder.Header().Get("Retry-After"))
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}
