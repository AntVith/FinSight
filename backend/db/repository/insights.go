package repository

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"time"

	"github.com/AntVith/FinSight/backend/db"
)

type Insight struct {
	ID              int
	UserID          int
	Summary         string
	TopCategories   []CategorySummary
	Anomalies       []Anomaly
	Recommendations []string
	PeriodStart     time.Time
	PeriodEnd       time.Time
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

type CategorySummary struct {
	Category    string  `json:"category"`
	TotalAmount float64 `json:"total_amount"`
	Count       int     `json:"count"`
}

type Anomaly struct {
	TransactionID string  `json:"transaction_id"`
	Name          string  `json:"name"`
	Amount        float64 `json:"amount"`
	Reason        string  `json:"reason"`
}

// InsightRetention is how many insights are kept per user; older rows are
// deleted after each successful insert.
const InsightRetention = 12

// InsertInsight appends one insight run for the user, then trims the user's
// history to the InsightRetention most recent rows in the same transaction.
func InsertInsight(ctx context.Context, insight Insight) error {
	topCategories, err := json.Marshal(insight.TopCategories)
	if err != nil {
		return fmt.Errorf("repository: insert insight: marshal top categories: %w", err)
	}

	anomalies, err := json.Marshal(insight.Anomalies)
	if err != nil {
		return fmt.Errorf("repository: insert insight: marshal anomalies: %w", err)
	}

	recommendations, err := json.Marshal(insight.Recommendations)
	if err != nil {
		return fmt.Errorf("repository: insert insight: marshal recommendations: %w", err)
	}

	tx, err := db.DB.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("repository: insert insight: begin: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO finsight.insights
			(user_id, summary, top_categories, anomalies, recommendations, period_start, period_end)
		VALUES ($1, $2, $3, $4, $5, $6::date, $7::date)
	`, insight.UserID, insight.Summary, topCategories, anomalies, recommendations,
		insight.PeriodStart, insight.PeriodEnd); err != nil {
		return fmt.Errorf("repository: insert insight: insert: %w", err)
	}

	if _, err := tx.ExecContext(ctx, `
		DELETE FROM finsight.insights
		WHERE user_id = $1
		  AND id NOT IN (
			SELECT id FROM finsight.insights
			WHERE user_id = $1
			ORDER BY created_at DESC, id DESC
			LIMIT $2
		  )
	`, insight.UserID, InsightRetention); err != nil {
		return fmt.Errorf("repository: insert insight: trim history: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return fmt.Errorf("repository: insert insight: commit: %w", err)
	}
	return nil
}

// InsightHistoryEntry is one past insight in the history list.
type InsightHistoryEntry struct {
	ID          int
	PeriodStart time.Time
	PeriodEnd   time.Time
	Summary     string
	CreatedAt   time.Time
}

// ListInsightHistory returns every stored insight run for the user, newest
// first, capped at limit. Runs in the same month are all listed so that each
// sync that stored an insight is visible. Only the given user's rows are read.
func ListInsightHistory(ctx context.Context, userID int, limit int) ([]InsightHistoryEntry, error) {
	rows, err := db.DB.QueryContext(ctx, `
		SELECT id, period_start, period_end, COALESCE(summary, ''), created_at
		FROM finsight.insights
		WHERE user_id = $1
		ORDER BY created_at DESC, id DESC
		LIMIT $2
	`, userID, limit)
	if err != nil {
		return nil, fmt.Errorf("repository: list insight history: %w", err)
	}
	defer rows.Close()

	var history []InsightHistoryEntry
	for rows.Next() {
		var entry InsightHistoryEntry
		if err := rows.Scan(&entry.ID, &entry.PeriodStart, &entry.PeriodEnd, &entry.Summary, &entry.CreatedAt); err != nil {
			return nil, fmt.Errorf("repository: list insight history: scan: %w", err)
		}
		history = append(history, entry)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("repository: list insight history: rows: %w", err)
	}
	return history, nil
}

// GetInsightByUserID returns the user's most recent insight, or nil if none.
func GetInsightByUserID(ctx context.Context, userID int) (*Insight, error) {
	var insight Insight
	var topCategoriesJSON, anomaliesJSON, recommendationsJSON []byte

	err := db.DB.QueryRowContext(ctx, `
		SELECT id, user_id, summary, top_categories, anomalies, recommendations, period_start, period_end, created_at, updated_at
		FROM finsight.insights
		WHERE user_id = $1
		ORDER BY created_at DESC, id DESC
		LIMIT 1
	`, userID).Scan(
		&insight.ID,
		&insight.UserID,
		&insight.Summary,
		&topCategoriesJSON,
		&anomaliesJSON,
		&recommendationsJSON,
		&insight.PeriodStart,
		&insight.PeriodEnd,
		&insight.CreatedAt,
		&insight.UpdatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("error querying insight: %w", err)
	}

	if err := json.Unmarshal(topCategoriesJSON, &insight.TopCategories); err != nil {
		return nil, fmt.Errorf("error unmarshaling top categories: %w", err)
	}

	if err := json.Unmarshal(anomaliesJSON, &insight.Anomalies); err != nil {
		return nil, fmt.Errorf("error unmarshaling anomalies: %w", err)
	}

	if err := json.Unmarshal(recommendationsJSON, &insight.Recommendations); err != nil {
		return nil, fmt.Errorf("error unmarshaling recommendations: %w", err)
	}

	return &insight, nil
}
