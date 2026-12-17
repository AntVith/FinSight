package repository

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	"github.com/AntVith/FinSight/backend/db"
)

// Budget mirrors one row in finsight.budgets.
type Budget struct {
	ID              int
	UserID          int
	CategoryPrimary string
	MonthlyLimit    float64
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

// UpsertBudget creates or updates the user's budget for one category.
func UpsertBudget(ctx context.Context, userID int, categoryPrimary string, monthlyLimit float64) (*Budget, error) {
	var budget Budget
	err := db.DB.QueryRowContext(ctx, `
		INSERT INTO finsight.budgets (user_id, category_primary, monthly_limit)
		VALUES ($1, $2, $3)
		ON CONFLICT (user_id, category_primary) DO UPDATE SET
			monthly_limit = EXCLUDED.monthly_limit,
			updated_at    = NOW()
		RETURNING id, user_id, category_primary, monthly_limit::float8, created_at, updated_at
	`, userID, categoryPrimary, monthlyLimit).Scan(
		&budget.ID, &budget.UserID, &budget.CategoryPrimary, &budget.MonthlyLimit,
		&budget.CreatedAt, &budget.UpdatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("repository: upsert budget: %w", err)
	}
	return &budget, nil
}

// ListBudgetsByUserID returns all of the user's budgets ordered by category.
func ListBudgetsByUserID(ctx context.Context, userID int) ([]Budget, error) {
	rows, err := db.DB.QueryContext(ctx, `
		SELECT id, user_id, category_primary, monthly_limit::float8, created_at, updated_at
		FROM finsight.budgets
		WHERE user_id = $1
		ORDER BY category_primary
	`, userID)
	if err != nil {
		return nil, fmt.Errorf("repository: list budgets: %w", err)
	}
	defer rows.Close()

	var budgets []Budget
	for rows.Next() {
		var budget Budget
		if err := rows.Scan(
			&budget.ID, &budget.UserID, &budget.CategoryPrimary, &budget.MonthlyLimit,
			&budget.CreatedAt, &budget.UpdatedAt,
		); err != nil {
			return nil, fmt.Errorf("repository: list budgets: scan: %w", err)
		}
		budgets = append(budgets, budget)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("repository: list budgets: rows: %w", err)
	}
	return budgets, nil
}

// DeleteBudget removes the user's budget for a category and reports whether a row existed.
func DeleteBudget(ctx context.Context, userID int, categoryPrimary string) (bool, error) {
	var result sql.Result
	result, err := db.DB.ExecContext(ctx, `
		DELETE FROM finsight.budgets WHERE user_id = $1 AND category_primary = $2
	`, userID, categoryPrimary)
	if err != nil {
		return false, fmt.Errorf("repository: delete budget: %w", err)
	}
	affected, err := result.RowsAffected()
	if err != nil {
		return false, fmt.Errorf("repository: delete budget: rows affected: %w", err)
	}
	return affected > 0, nil
}
