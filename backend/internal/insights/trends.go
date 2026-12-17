package insights

import (
	"context"
	"fmt"
	"sort"
	"time"

	"github.com/AntVith/FinSight/backend/db/repository"
)

// Bounds for the trends window, in calendar months.
const (
	DefaultTrendMonths = 6
	MaxTrendMonths     = 12
)

// TrendCategory is one category's spend within a month.
type TrendCategory struct {
	CategoryPrimary string  `json:"category_primary"`
	Total           float64 `json:"total"`
}

// TrendMonth is one calendar month of settled spend.
type TrendMonth struct {
	Month      string          `json:"month"`
	Categories []TrendCategory `json:"categories"`
	Total      float64         `json:"total"`
}

// Trends is the month-over-month spend series, oldest month first.
type Trends struct {
	Months []TrendMonth `json:"months"`
}

type spendLoader func(ctx context.Context, userID int, month time.Time) ([]repository.CategorySpend, error)

// BuildTrends returns the last `months` calendar months ending at the month
// containing now, zero-filled. Pending transactions are excluded so history
// does not shift when they post.
func BuildTrends(ctx context.Context, userID int, months int, now time.Time) (Trends, error) {
	return buildTrends(ctx, userID, months, now, func(ctx context.Context, userID int, month time.Time) ([]repository.CategorySpend, error) {
		return repository.MonthlyCategorySpend(ctx, userID, month, false)
	})
}

func buildTrends(ctx context.Context, userID int, months int, now time.Time, load spendLoader) (Trends, error) {
	utcNow := now.UTC()
	currentMonth := time.Date(utcNow.Year(), utcNow.Month(), 1, 0, 0, 0, 0, time.UTC)

	series := make([]TrendMonth, 0, months)
	for offset := months - 1; offset >= 0; offset-- {
		month := currentMonth.AddDate(0, -offset, 0)
		spend, err := load(ctx, userID, month)
		if err != nil {
			return Trends{}, fmt.Errorf("insights: trends for %s: %w", month.Format("2006-01"), err)
		}
		entry := TrendMonth{Month: month.Format("2006-01"), Categories: []TrendCategory{}}
		for _, row := range spend {
			entry.Categories = append(entry.Categories, TrendCategory{CategoryPrimary: row.CategoryPrimary, Total: row.Total})
			entry.Total += row.Total
		}
		sort.SliceStable(entry.Categories, func(i, j int) bool {
			return entry.Categories[i].Total > entry.Categories[j].Total
		})
		series = append(series, entry)
	}
	return Trends{Months: series}, nil
}
