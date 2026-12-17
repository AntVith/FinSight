package budgets

import (
	"testing"
	"time"

	"github.com/AntVith/FinSight/backend/db/repository"
)

func utc(year int, month time.Month, day int) time.Time {
	return time.Date(year, month, day, 12, 0, 0, 0, time.UTC)
}

func TestEvaluateProjectedOverrunWarnsOnDayTen(t *testing.T) {
	month := time.Date(2026, time.November, 1, 0, 0, 0, 0, time.UTC)
	now := utc(2026, time.November, 10)

	line := Evaluate("FOOD_AND_DRINK", 250, 100, month, now)
	if line.ProjectedSpend != 300 {
		t.Fatalf("projected = %v, want 300", line.ProjectedSpend)
	}
	if line.Status != StatusWarning {
		t.Fatalf("status = %q, want warning", line.Status)
	}
	if line.Remaining != 150 || line.PercentUsed != 40 {
		t.Fatalf("remaining/percent = %v/%v", line.Remaining, line.PercentUsed)
	}
}

func TestEvaluateProjectionEqualToLimitIsOK(t *testing.T) {
	month := time.Date(2026, time.November, 1, 0, 0, 0, 0, time.UTC)
	line := Evaluate("FOOD_AND_DRINK", 300, 100, month, utc(2026, time.November, 10))
	if line.ProjectedSpend != 300 || line.Status != StatusOK {
		t.Fatalf("got projected %v status %q", line.ProjectedSpend, line.Status)
	}
}

func TestEvaluateQuietPeriodSuppressesWarning(t *testing.T) {
	month := time.Date(2026, time.November, 1, 0, 0, 0, 0, time.UTC)
	line := Evaluate("FOOD_AND_DRINK", 200, 50, month, utc(2026, time.November, 3))
	if line.Status != StatusOK {
		t.Fatalf("status = %q, want ok during first 3 days", line.Status)
	}
	line = Evaluate("FOOD_AND_DRINK", 200, 50, month, utc(2026, time.November, 4))
	if line.Status != StatusWarning {
		t.Fatalf("status = %q, want warning on day 4", line.Status)
	}
}

func TestEvaluateSpentAboveLimitIsOverEvenInQuietPeriod(t *testing.T) {
	month := time.Date(2026, time.November, 1, 0, 0, 0, 0, time.UTC)
	line := Evaluate("FOOD_AND_DRINK", 100, 150, month, utc(2026, time.November, 2))
	if line.Status != StatusOver || line.Remaining != -50 {
		t.Fatalf("got status %q remaining %v", line.Status, line.Remaining)
	}
}

func TestEvaluatePastMonthProjectionEqualsSpent(t *testing.T) {
	month := time.Date(2026, time.October, 1, 0, 0, 0, 0, time.UTC)
	line := Evaluate("FOOD_AND_DRINK", 500, 120.5, month, utc(2026, time.November, 20))
	if line.ProjectedSpend != 120.5 || line.Status != StatusOK {
		t.Fatalf("got projected %v status %q", line.ProjectedSpend, line.Status)
	}
}

func TestAssembleSumsUnbudgetedSpend(t *testing.T) {
	month := time.Date(2026, time.November, 1, 0, 0, 0, 0, time.UTC)
	summary := Assemble(month, utc(2026, time.November, 15),
		[]repository.Budget{{CategoryPrimary: "FOOD_AND_DRINK", MonthlyLimit: 400}},
		[]repository.CategorySpend{
			{CategoryPrimary: "FOOD_AND_DRINK", Total: 90},
			{CategoryPrimary: "TRAVEL", Total: 40.25},
			{CategoryPrimary: "ENTERTAINMENT", Total: 10},
		})
	if summary.Month != "2026-11" || summary.UnbudgetedSpent != 50.25 {
		t.Fatalf("got month %q unbudgeted %v", summary.Month, summary.UnbudgetedSpent)
	}
	if len(summary.Budgets) != 1 || summary.Budgets[0].Spent != 90 {
		t.Fatalf("unexpected budget lines: %+v", summary.Budgets)
	}
}

func TestValidateLimit(t *testing.T) {
	for _, bad := range []float64{0, -5, 0.001, 2e9} {
		if _, err := ValidateLimit(bad); err == nil {
			t.Errorf("ValidateLimit(%v) accepted", bad)
		}
	}
	if got, err := ValidateLimit(400.456); err != nil || got != 400.46 {
		t.Errorf("ValidateLimit(400.456) = %v, %v", got, err)
	}
}

func TestValidateCategory(t *testing.T) {
	for _, bad := range []string{"", "food", "FOOD AND", "INCOME", "TRANSFER_OUT", "1FOOD"} {
		if ValidateCategory(bad) == nil {
			t.Errorf("ValidateCategory(%q) accepted", bad)
		}
	}
	if err := ValidateCategory("FOOD_AND_DRINK"); err != nil {
		t.Errorf("valid category rejected: %v", err)
	}
}

func TestParseMonth(t *testing.T) {
	if _, err := ParseMonth("bad"); err == nil {
		t.Error("ParseMonth accepted bad input")
	}
	got, err := ParseMonth("2026-11")
	if err != nil || got.Month() != time.November || got.Day() != 1 {
		t.Errorf("ParseMonth = %v, %v", got, err)
	}
}
