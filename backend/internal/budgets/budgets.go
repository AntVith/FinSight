// Package budgets turns stored limits and monthly spend into the status
// figures shown on the Budgets tab.
package budgets

import (
	"context"
	"fmt"
	"math"
	"regexp"
	"time"

	"github.com/AntVith/FinSight/backend/db/repository"
)

// Status values for a budget in a given month.
const (
	StatusOK      = "ok"
	StatusWarning = "warning"
	StatusOver    = "over"
)

// warningQuietDays suppresses pace warnings early in a month, when a few
// charges extrapolate to a misleading projection.
const warningQuietDays = 3

// MaxMonthlyLimit keeps limits inside numeric(12,2) with headroom.
const MaxMonthlyLimit = 1_000_000_000.0

var categoryPattern = regexp.MustCompile(`^[A-Z][A-Z0-9_]{0,63}$`)

// Line is one budget with its spend figures for a month.
type Line struct {
	CategoryPrimary string  `json:"category_primary"`
	MonthlyLimit    float64 `json:"monthly_limit"`
	Spent           float64 `json:"spent"`
	Remaining       float64 `json:"remaining"`
	PercentUsed     float64 `json:"percent_used"`
	ProjectedSpend  float64 `json:"projected_spend"`
	Status          string  `json:"status"`
}

// Summary is the full response for one month.
type Summary struct {
	Month           string  `json:"month"`
	UnbudgetedSpent float64 `json:"unbudgeted_spent"`
	Budgets         []Line  `json:"budgets"`
}

// ParseMonth parses YYYY-MM into the UTC first day of that month.
func ParseMonth(raw string) (time.Time, error) {
	parsed, err := time.Parse("2006-01", raw)
	if err != nil {
		return time.Time{}, fmt.Errorf("budgets: parse month: %w", err)
	}
	return parsed.UTC(), nil
}

// ValidateCategory reports whether category is an allowed budget key: an
// uppercase Plaid-style primary category that is not income or a transfer.
func ValidateCategory(category string) error {
	if !categoryPattern.MatchString(category) {
		return fmt.Errorf("budgets: malformed category")
	}
	for _, excluded := range repository.NonSpendCategories {
		if category == excluded {
			return fmt.Errorf("budgets: category is not budgetable")
		}
	}
	return nil
}

// ValidateLimit checks a monthly limit and rounds it to cents.
func ValidateLimit(limit float64) (float64, error) {
	if math.IsNaN(limit) || math.IsInf(limit, 0) || limit <= 0 || limit > MaxMonthlyLimit {
		return 0, fmt.Errorf("budgets: monthly_limit out of range")
	}
	rounded := roundTo(limit, 2)
	if rounded <= 0 {
		return 0, fmt.Errorf("budgets: monthly_limit out of range")
	}
	return rounded, nil
}

func roundTo(value float64, places int) float64 {
	factor := math.Pow(10, float64(places))
	return math.Round(value*factor) / factor
}

// Project estimates month-end spend. For the month containing now it scales
// spend by days elapsed (UTC); for any other month it is spend as recorded.
func Project(spent float64, month time.Time, now time.Time) float64 {
	now = now.UTC()
	if now.Year() != month.Year() || now.Month() != month.Month() {
		return roundTo(spent, 2)
	}
	daysInMonth := month.AddDate(0, 1, -1).Day()
	return roundTo(spent/float64(now.Day())*float64(daysInMonth), 2)
}

// Evaluate builds one budget line. A warning needs a projected overrun, a
// current-month view, and more than warningQuietDays elapsed.
func Evaluate(category string, limit, spent float64, month time.Time, now time.Time) Line {
	now = now.UTC()
	projected := Project(spent, month, now)
	isCurrentMonth := now.Year() == month.Year() && now.Month() == month.Month()

	status := StatusOK
	switch {
	case spent > limit:
		status = StatusOver
	case isCurrentMonth && now.Day() > warningQuietDays && projected > limit:
		status = StatusWarning
	}

	return Line{
		CategoryPrimary: category,
		MonthlyLimit:    limit,
		Spent:           roundTo(spent, 2),
		Remaining:       roundTo(limit-spent, 2),
		PercentUsed:     roundTo(spent/limit*100, 1),
		ProjectedSpend:  projected,
		Status:          status,
	}
}

// Assemble combines budgets with spend; spend in categories without a budget
// is summed into UnbudgetedSpent.
func Assemble(
	month time.Time,
	now time.Time,
	limits []repository.Budget,
	spend []repository.CategorySpend,
) Summary {
	spentByCategory := make(map[string]float64, len(spend))
	for _, entry := range spend {
		spentByCategory[entry.CategoryPrimary] = entry.Total
	}

	summary := Summary{Month: month.Format("2006-01"), Budgets: []Line{}}
	budgeted := make(map[string]bool, len(limits))
	for _, limit := range limits {
		budgeted[limit.CategoryPrimary] = true
		summary.Budgets = append(summary.Budgets,
			Evaluate(limit.CategoryPrimary, limit.MonthlyLimit, spentByCategory[limit.CategoryPrimary], month, now))
	}
	var unbudgeted float64
	for _, entry := range spend {
		if !budgeted[entry.CategoryPrimary] {
			unbudgeted += entry.Total
		}
	}
	summary.UnbudgetedSpent = roundTo(unbudgeted, 2)
	return summary
}

// BuildSummary loads limits and pending-inclusive spend for the month and assembles the response.
func BuildSummary(ctx context.Context, userID int, month time.Time, now time.Time) (Summary, error) {
	limits, err := repository.ListBudgetsByUserID(ctx, userID)
	if err != nil {
		return Summary{}, fmt.Errorf("budgets: build summary: %w", err)
	}
	spend, err := repository.MonthlyCategorySpend(ctx, userID, month, true)
	if err != nil {
		return Summary{}, fmt.Errorf("budgets: build summary: %w", err)
	}
	return Assemble(month, now, limits, spend), nil
}
