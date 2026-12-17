package repository

import (
	"context"
	"fmt"
	"time"

	"github.com/lib/pq"

	"github.com/AntVith/FinSight/backend/db"
)

// NonSpendCategories lists the Plaid primary categories that never count as
// spending: income, transfers, and loan payments. Every spend aggregation
// (budgets, insight history, recurring charges) shares this list.
var NonSpendCategories = []string{"INCOME", "TRANSFER_IN", "TRANSFER_OUT", "LOAN_PAYMENTS"}

// UncategorizedCategory is the bucket for outflows that carry no Plaid category.
const UncategorizedCategory = "OTHER"

// CategorySpend is the total outflow for one primary category in one month.
type CategorySpend struct {
	CategoryPrimary string
	Total           float64
	Count           int
}

// MonthlyCategorySpend sums outflows (Plaid amount > 0) per primary category
// for the calendar month containing monthStart, using UTC month boundaries.
// Income and transfers are always excluded. Pending rows count only when
// includePending is true. Only the given user's rows are read.
func MonthlyCategorySpend(
	ctx context.Context,
	userID int,
	monthStart time.Time,
	includePending bool,
) ([]CategorySpend, error) {
	utcStart := time.Date(monthStart.Year(), monthStart.Month(), 1, 0, 0, 0, 0, time.UTC)
	utcEnd := utcStart.AddDate(0, 1, 0)

	rows, err := db.DB.QueryContext(ctx, `
		SELECT COALESCE(NULLIF(category_primary, ''), $6) AS category, SUM(amount)::float8, COUNT(*)
		FROM finsight.transactions
		WHERE user_id = $1
		  AND amount > 0
		  AND date >= $2::date
		  AND date <  $3::date
		  AND ($4::boolean OR pending = FALSE)
		  AND NOT (COALESCE(category_primary, '') = ANY($5::text[]))
		GROUP BY category
		ORDER BY category
	`, userID, utcStart, utcEnd, includePending, pq.Array(NonSpendCategories), UncategorizedCategory)
	if err != nil {
		return nil, fmt.Errorf("repository: monthly category spend: %w", err)
	}
	defer rows.Close()

	var spendByCategory []CategorySpend
	for rows.Next() {
		var entry CategorySpend
		if err := rows.Scan(&entry.CategoryPrimary, &entry.Total, &entry.Count); err != nil {
			return nil, fmt.Errorf("repository: monthly category spend: scan: %w", err)
		}
		spendByCategory = append(spendByCategory, entry)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("repository: monthly category spend: rows: %w", err)
	}
	return spendByCategory, nil
}
