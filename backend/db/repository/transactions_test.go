package repository

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestUpsertTransactionsWritesEveryRowInOneTransaction(t *testing.T) {
	mock := useMockDB(t)
	day := time.Date(2025, 3, 4, 0, 0, 0, 0, time.UTC)
	accountID := 5
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.transactions .* ON CONFLICT \(plaid_transaction_id\)`).
		WithArgs(1, 2, "fake-txn-1", 12.5, day, "Test Merchant", "Test Merchant", "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT", false, &accountID).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectExec(`INSERT INTO finsight\.transactions`).
		WithArgs(1, 2, "fake-txn-2", 3.0, day, "Other", "", "", "", true, nil).
		WillReturnResult(sqlmock.NewResult(2, 1))
	mock.ExpectCommit()

	err := UpsertTransactions(context.Background(), []Transaction{
		{ItemID: 1, UserID: 2, PlaidTransactionID: "fake-txn-1", Amount: 12.5, Date: day, Name: "Test Merchant", MerchantName: "Test Merchant", CategoryPrimary: "FOOD_AND_DRINK", CategoryDetailed: "FOOD_AND_DRINK_RESTAURANT", AccountID: &accountID},
		{ItemID: 1, UserID: 2, PlaidTransactionID: "fake-txn-2", Amount: 3, Date: day, Name: "Other", Pending: true},
	})
	if err != nil {
		t.Fatalf("UpsertTransactions: %v", err)
	}
}

func TestUpsertTransactionsFailureModes(t *testing.T) {
	boom := errors.New("boom")
	ledger := []Transaction{{PlaidTransactionID: "fake-txn-1"}}
	cases := map[string]struct {
		arrange func(mock sqlmock.Sqlmock)
		want    string
	}{
		"begin fails": {
			arrange: func(mock sqlmock.Sqlmock) { mock.ExpectBegin().WillReturnError(boom) },
			want:    "starting transaction",
		},
		"exec fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`INSERT INTO finsight\.transactions`).WillReturnError(boom)
				mock.ExpectRollback()
			},
			want: "upserting transaction fake-txn-1",
		},
		"commit fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`INSERT INTO finsight\.transactions`).WillReturnResult(sqlmock.NewResult(1, 1))
				mock.ExpectCommit().WillReturnError(boom)
			},
			want: "committing transaction",
		},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			mock := useMockDB(t)
			testCase.arrange(mock)
			err := UpsertTransactions(context.Background(), ledger)
			if err == nil || !errors.Is(err, boom) || !strings.Contains(err.Error(), testCase.want) {
				t.Fatalf("expected wrapped error containing %q, got %v", testCase.want, err)
			}
		})
	}
}

func TestDeleteTransactionsSkipsEmptyInput(t *testing.T) {
	useMockDB(t)
	if err := DeleteTransactions(context.Background(), nil); err != nil {
		t.Fatalf("DeleteTransactions: %v", err)
	}
}

func TestDeleteTransactionsDeletesEachIDInOneTransaction(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectBegin()
	mock.ExpectExec(`DELETE FROM finsight\.transactions\s+WHERE plaid_transaction_id`).WithArgs("fake-txn-1").WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec(`DELETE FROM finsight\.transactions`).WithArgs("fake-txn-2").WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectCommit()

	if err := DeleteTransactions(context.Background(), []string{"fake-txn-1", "fake-txn-2"}); err != nil {
		t.Fatalf("DeleteTransactions: %v", err)
	}
}

func TestDeleteTransactionsFailureModes(t *testing.T) {
	boom := errors.New("boom")
	ids := []string{"fake-txn-1"}
	cases := map[string]struct {
		arrange func(mock sqlmock.Sqlmock)
		want    string
	}{
		"begin fails": {
			arrange: func(mock sqlmock.Sqlmock) { mock.ExpectBegin().WillReturnError(boom) },
			want:    "starting transaction",
		},
		"exec fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`DELETE FROM finsight\.transactions`).WillReturnError(boom)
				mock.ExpectRollback()
			},
			want: "deleting transaction fake-txn-1",
		},
		"commit fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`DELETE FROM finsight\.transactions`).WillReturnResult(sqlmock.NewResult(0, 1))
				mock.ExpectCommit().WillReturnError(boom)
			},
			want: "committing transaction",
		},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			mock := useMockDB(t)
			testCase.arrange(mock)
			err := DeleteTransactions(context.Background(), ids)
			if err == nil || !errors.Is(err, boom) || !strings.Contains(err.Error(), testCase.want) {
				t.Fatalf("expected wrapped error containing %q, got %v", testCase.want, err)
			}
		})
	}
}

var transactionColumns = []string{
	"id", "item_id", "user_id", "plaid_transaction_id", "amount", "date", "name", "merchant_name",
	"category_primary", "category_detailed", "pending", "account_id",
}

func TestGetTransactionsByUserIDMapsRows(t *testing.T) {
	mock := useMockDB(t)
	day := time.Date(2025, 3, 4, 0, 0, 0, 0, time.UTC)
	mock.ExpectQuery(`FROM finsight\.transactions\s+WHERE user_id .* ORDER BY date DESC`).
		WithArgs(2).
		WillReturnRows(sqlmock.NewRows(transactionColumns).
			AddRow(1, 3, 2, "fake-txn-1", 12.5, day, "Test Merchant", "Test Merchant", "FOOD_AND_DRINK", "FOOD_AND_DRINK_RESTAURANT", false, 5).
			AddRow(2, 3, 2, "fake-txn-2", 3.0, day, "Other", "", "", "", true, nil))

	ledger, err := GetTransactionsByUserID(context.Background(), 2)
	if err != nil {
		t.Fatalf("GetTransactionsByUserID: %v", err)
	}
	if len(ledger) != 2 {
		t.Fatalf("expected 2 rows, got %d", len(ledger))
	}
	first, second := ledger[0], ledger[1]
	if first.PlaidTransactionID != "fake-txn-1" || first.Amount != 12.5 || !first.Date.Equal(day) ||
		first.AccountID == nil || *first.AccountID != 5 || first.Pending {
		t.Fatalf("unexpected first transaction: %+v", first)
	}
	if second.AccountID != nil || !second.Pending || second.MerchantName != "" {
		t.Fatalf("unexpected second transaction: %+v", second)
	}
}

func TestGetTransactionsByUserIDFailureModes(t *testing.T) {
	boom := errors.New("boom")
	t.Run("query fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.transactions`).WillReturnError(boom)
		if _, err := GetTransactionsByUserID(context.Background(), 2); !errors.Is(err, boom) {
			t.Fatalf("expected wrapped error, got %v", err)
		}
	})
	t.Run("scan fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.transactions`).WillReturnRows(sqlmock.NewRows(transactionColumns).
			AddRow("not-a-number", 3, 2, "p", 1.0, time.Now(), "n", "", "", "", false, nil))
		_, err := GetTransactionsByUserID(context.Background(), 2)
		if err == nil || !strings.Contains(err.Error(), "scanning transaction") {
			t.Fatalf("expected scan error, got %v", err)
		}
	})
}

func TestGetTransactionsByUserIDSurfacesRowIterationError(t *testing.T) {
	mock := useMockDB(t)
	cause := errors.New("row boom")
	day := time.Date(2025, 3, 4, 0, 0, 0, 0, time.UTC)
	rows := sqlmock.NewRows([]string{"id", "item_id", "user_id", "plaid_transaction_id", "amount", "date", "name", "merchant_name", "category_primary", "category_detailed", "pending", "account_id"}).
		AddRow(1, 2, 3, "fake-txn-1", 12.5, day, "Test Merchant", "", "", "", false, nil).
		RowError(0, cause)
	mock.ExpectQuery(`SELECT .* FROM finsight\.transactions`).WithArgs(3).WillReturnRows(rows)

	transactions, err := GetTransactionsByUserID(context.Background(), 3)
	if !errors.Is(err, cause) {
		t.Fatalf("expected error wrapping row cause, got %v", err)
	}
	if !strings.Contains(err.Error(), "repository: iterate transactions") {
		t.Errorf("expected iterate context, got %q", err.Error())
	}
	if transactions != nil {
		t.Errorf("expected nil transactions, got %v", transactions)
	}
}
