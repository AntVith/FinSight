package repository

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func floatPointer(value float64) *float64 { return &value }

func TestUpsertAccountsSkipsEmptyInput(t *testing.T) {
	// No expectations registered: any database call would fail the mock.
	useMockDB(t)
	if err := UpsertAccounts(context.Background(), nil); err != nil {
		t.Fatalf("UpsertAccounts: %v", err)
	}
}

func TestUpsertAccountsWritesEveryRowInOneTransaction(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.accounts .* ON CONFLICT \(plaid_account_id\)`).
		WithArgs(1, 2, "fake-acct-1", "Checking", "Checking Official", "depository", "checking", "0000", floatPointer(10.5), floatPointer(9), "USD").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectExec(`INSERT INTO finsight\.accounts`).
		WithArgs(1, 2, "fake-acct-2", "Card", "", "credit", "", "", nil, nil, "").
		WillReturnResult(sqlmock.NewResult(2, 1))
	mock.ExpectCommit()

	err := UpsertAccounts(context.Background(), []Account{
		{ItemID: 1, UserID: 2, PlaidAccountID: "fake-acct-1", Name: "Checking", OfficialName: "Checking Official", Type: "depository", Subtype: "checking", Mask: "0000", BalanceCurrent: floatPointer(10.5), BalanceAvailable: floatPointer(9), ISOCurrencyCode: "USD"},
		{ItemID: 1, UserID: 2, PlaidAccountID: "fake-acct-2", Name: "Card", Type: "credit"},
	})
	if err != nil {
		t.Fatalf("UpsertAccounts: %v", err)
	}
}

func TestUpsertAccountsFailureModes(t *testing.T) {
	boom := errors.New("boom")
	account := []Account{{PlaidAccountID: "fake-acct-1"}}
	cases := map[string]struct {
		arrange func(mock sqlmock.Sqlmock)
		want    string
	}{
		"begin fails": {
			arrange: func(mock sqlmock.Sqlmock) { mock.ExpectBegin().WillReturnError(boom) },
			want:    "begin tx",
		},
		"exec fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`INSERT INTO finsight\.accounts`).WillReturnError(boom)
				mock.ExpectRollback()
			},
			want: "exec for fake-acct-1",
		},
		"commit fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`INSERT INTO finsight\.accounts`).WillReturnResult(sqlmock.NewResult(1, 1))
				mock.ExpectCommit().WillReturnError(boom)
			},
			want: "commit",
		},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			mock := useMockDB(t)
			testCase.arrange(mock)
			err := UpsertAccounts(context.Background(), account)
			if err == nil || !errors.Is(err, boom) || !strings.Contains(err.Error(), testCase.want) {
				t.Fatalf("expected wrapped error containing %q, got %v", testCase.want, err)
			}
		})
	}
}

var accountColumns = []string{
	"id", "item_id", "user_id", "plaid_account_id", "institution_name", "name", "official_name",
	"type", "subtype", "mask", "balance_current", "balance_available", "iso_currency_code",
}

func TestGetAccountsByUserIDMapsRows(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.accounts a\s+JOIN finsight\.items i .* WHERE a\.user_id`).
		WithArgs(2).
		WillReturnRows(sqlmock.NewRows(accountColumns).
			AddRow(1, 3, 2, "fake-acct-1", "Test Bank", "Checking", "Checking Official", "depository", "checking", "0000", 10.5, 9.0, "USD").
			AddRow(2, 3, 2, "fake-acct-2", "Test Bank", "Card", "", "credit", "", "", nil, nil, ""))

	accounts, err := GetAccountsByUserID(context.Background(), 2)
	if err != nil {
		t.Fatalf("GetAccountsByUserID: %v", err)
	}
	if len(accounts) != 2 {
		t.Fatalf("expected 2 accounts, got %d", len(accounts))
	}
	first, second := accounts[0], accounts[1]
	if first.ID != 1 || first.ItemID != 3 || first.PlaidAccountID != "fake-acct-1" || first.InstitutionName != "Test Bank" ||
		first.Subtype != "checking" || first.BalanceCurrent == nil || *first.BalanceCurrent != 10.5 ||
		first.BalanceAvailable == nil || *first.BalanceAvailable != 9 || first.ISOCurrencyCode != "USD" {
		t.Fatalf("unexpected first account: %+v", first)
	}
	if second.BalanceCurrent != nil || second.BalanceAvailable != nil || second.Name != "Card" {
		t.Fatalf("expected null balances to stay nil: %+v", second)
	}
}

func TestGetAccountsByUserIDFailureModes(t *testing.T) {
	boom := errors.New("boom")
	cases := map[string]struct {
		arrange func(mock sqlmock.Sqlmock)
		want    string
	}{
		"query fails": {
			arrange: func(mock sqlmock.Sqlmock) { mock.ExpectQuery(`FROM finsight\.accounts`).WillReturnError(boom) },
			want:    "query",
		},
		"scan fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.accounts`).WillReturnRows(sqlmock.NewRows(accountColumns).
					AddRow("not-a-number", 3, 2, "p", "b", "n", "o", "t", "s", "m", nil, nil, "USD"))
			},
			want: "scan",
		},
		"iteration fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.accounts`).WillReturnRows(sqlmock.NewRows(accountColumns).
					AddRow(1, 3, 2, "p", "b", "n", "o", "t", "s", "m", nil, nil, "USD").
					RowError(0, boom))
			},
			want: "boom",
		},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			mock := useMockDB(t)
			testCase.arrange(mock)
			_, err := GetAccountsByUserID(context.Background(), 2)
			if err == nil || !strings.Contains(err.Error(), testCase.want) {
				t.Fatalf("expected error containing %q, got %v", testCase.want, err)
			}
		})
	}
}

func TestGetAccountIDMapByItemID(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`SELECT plaid_account_id, id\s+FROM finsight\.accounts\s+WHERE item_id`).
		WithArgs(3).
		WillReturnRows(sqlmock.NewRows([]string{"plaid_account_id", "id"}).AddRow("fake-acct-1", 1).AddRow("fake-acct-2", 2))

	idMap, err := GetAccountIDMapByItemID(context.Background(), 3)
	if err != nil {
		t.Fatalf("GetAccountIDMapByItemID: %v", err)
	}
	if len(idMap) != 2 || idMap["fake-acct-1"] != 1 || idMap["fake-acct-2"] != 2 {
		t.Fatalf("unexpected map: %v", idMap)
	}
}

func TestGetAccountIDMapByItemIDFailureModes(t *testing.T) {
	boom := errors.New("boom")
	t.Run("query fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.accounts`).WillReturnError(boom)
		if _, err := GetAccountIDMapByItemID(context.Background(), 3); !errors.Is(err, boom) {
			t.Fatalf("expected wrapped error, got %v", err)
		}
	})
	t.Run("scan fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.accounts`).
			WillReturnRows(sqlmock.NewRows([]string{"plaid_account_id", "id"}).AddRow("fake-acct-1", "not-a-number"))
		_, err := GetAccountIDMapByItemID(context.Background(), 3)
		if err == nil || !strings.Contains(err.Error(), "scan") {
			t.Fatalf("expected scan error, got %v", err)
		}
	})
}
