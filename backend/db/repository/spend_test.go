package repository_test

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/testdb"
)

// createFakeUserWithItem inserts a fake user and item, removed on cleanup.
func createFakeUserWithItem(t *testing.T, label string) (userID int, itemID int) {
	t.Helper()
	ctx := context.Background()
	email := fmt.Sprintf("%s-%d@example.test", label, time.Now().UnixNano())
	userID, err := repository.CreateUser(ctx, email, "fake-hash", "Fake", "User")
	if err != nil {
		t.Fatalf("create user: %v", err)
	}
	t.Cleanup(func() {
		_, _ = db.DB.ExecContext(context.Background(), `DELETE FROM finsight.users WHERE id = $1`, userID)
	})
	err = db.DB.QueryRowContext(ctx, `
		INSERT INTO finsight.items (user_id, plaid_item_id, plaid_access_token, institution_name)
		VALUES ($1, $2, $3, 'Fake Bank') RETURNING id
	`, userID, fmt.Sprintf("fake-item-%d", time.Now().UnixNano()), fmt.Sprintf("fake-token-%d", time.Now().UnixNano())).Scan(&itemID)
	if err != nil {
		t.Fatalf("create item: %v", err)
	}
	return userID, itemID
}

func insertFakeTransaction(t *testing.T, userID, itemID int, key string, amount float64, date, category string, pending bool) {
	t.Helper()
	_, err := db.DB.ExecContext(context.Background(), `
		INSERT INTO finsight.transactions
			(item_id, user_id, plaid_transaction_id, amount, date, name, category_primary, pending)
		VALUES ($1, $2, $3, $4, $5, 'Fake merchant', $6, $7)
	`, itemID, userID, fmt.Sprintf("%s-%d", key, time.Now().UnixNano()), amount, date, category, pending)
	if err != nil {
		t.Fatalf("insert transaction: %v", err)
	}
}

func spendAsMap(entries []repository.CategorySpend) map[string]float64 {
	result := map[string]float64{}
	for _, entry := range entries {
		result[entry.CategoryPrimary] = entry.Total
	}
	return result
}

func TestMonthlyCategorySpend(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	userID, itemID := createFakeUserWithItem(t, "spend-a")
	otherUserID, otherItemID := createFakeUserWithItem(t, "spend-b")

	insertFakeTransaction(t, userID, itemID, "a1", 30.50, "2026-11-01", "FOOD_AND_DRINK", false)
	insertFakeTransaction(t, userID, itemID, "a2", 19.50, "2026-11-30", "FOOD_AND_DRINK", false)
	insertFakeTransaction(t, userID, itemID, "a3", 25, "2026-11-15", "FOOD_AND_DRINK", true)
	insertFakeTransaction(t, userID, itemID, "a4", 80, "2026-11-10", "TRAVEL", false)
	insertFakeTransaction(t, userID, itemID, "a5", -2000, "2026-11-05", "INCOME", false)
	insertFakeTransaction(t, userID, itemID, "a6", 500, "2026-11-06", "TRANSFER_OUT", false)
	insertFakeTransaction(t, userID, itemID, "a7", 120, "2026-11-07", "LOAN_PAYMENTS", false)
	insertFakeTransaction(t, userID, itemID, "a8", -15, "2026-11-08", "FOOD_AND_DRINK", false)
	insertFakeTransaction(t, userID, itemID, "a9", 11, "2026-11-09", "", false)
	insertFakeTransaction(t, userID, itemID, "b1", 99, "2026-10-31", "FOOD_AND_DRINK", false)
	insertFakeTransaction(t, userID, itemID, "b2", 77, "2026-12-01", "FOOD_AND_DRINK", false)
	insertFakeTransaction(t, otherUserID, otherItemID, "c1", 1000, "2026-11-12", "FOOD_AND_DRINK", false)

	november := time.Date(2026, time.November, 17, 9, 0, 0, 0, time.UTC)

	withPending, err := repository.MonthlyCategorySpend(ctx, userID, november, true)
	if err != nil {
		t.Fatalf("with pending: %v", err)
	}
	want := map[string]float64{"FOOD_AND_DRINK": 75, "TRAVEL": 80, repository.UncategorizedCategory: 11}
	if got := spendAsMap(withPending); fmt.Sprint(got) != fmt.Sprint(want) {
		t.Fatalf("with pending = %v, want %v", got, want)
	}

	settledOnly, err := repository.MonthlyCategorySpend(ctx, userID, november, false)
	if err != nil {
		t.Fatalf("settled only: %v", err)
	}
	if got := spendAsMap(settledOnly)["FOOD_AND_DRINK"]; got != 50 {
		t.Fatalf("settled food = %v, want 50", got)
	}
}

func TestBudgetRepositoryUpsertListDeleteIsolation(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	userID, _ := createFakeUserWithItem(t, "budget-a")
	otherUserID, _ := createFakeUserWithItem(t, "budget-b")

	if _, err := repository.UpsertBudget(ctx, userID, "FOOD_AND_DRINK", 400); err != nil {
		t.Fatalf("upsert: %v", err)
	}
	if _, err := repository.UpsertBudget(ctx, userID, "FOOD_AND_DRINK", 500); err != nil {
		t.Fatalf("upsert again: %v", err)
	}
	budgets, err := repository.ListBudgetsByUserID(ctx, userID)
	if err != nil || len(budgets) != 1 || budgets[0].MonthlyLimit != 500 {
		t.Fatalf("list = %+v, %v", budgets, err)
	}
	if others, _ := repository.ListBudgetsByUserID(ctx, otherUserID); len(others) != 0 {
		t.Fatalf("other user sees %d budgets", len(others))
	}
	if deleted, _ := repository.DeleteBudget(ctx, otherUserID, "FOOD_AND_DRINK"); deleted {
		t.Fatal("other user deleted someone else's budget")
	}
	if deleted, err := repository.DeleteBudget(ctx, userID, "FOOD_AND_DRINK"); err != nil || !deleted {
		t.Fatalf("delete = %v, %v", deleted, err)
	}
	if deleted, _ := repository.DeleteBudget(ctx, userID, "FOOD_AND_DRINK"); deleted {
		t.Fatal("second delete reported a row")
	}
}
