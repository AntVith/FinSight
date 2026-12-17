package insights

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"log"
	"strings"
	"testing"
	"time"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/testdb"
)

const validModelJSON = `{"summary":"Spending is up.","top_categories":[{"category":"WRONG","total_amount":999,"count":9}],"anomalies":[],"recommendations":["Cook more"]}`

func fixedNow() time.Time { return time.Date(2026, time.December, 17, 12, 0, 0, 0, time.UTC) }

func fakeSpendLoader(_ context.Context, _ int, month time.Time) ([]repository.CategorySpend, error) {
	if month.Month() == time.December {
		return []repository.CategorySpend{
			{CategoryPrimary: "TRAVEL", Total: 80, Count: 1},
			{CategoryPrimary: "FOOD_AND_DRINK", Total: 120.5, Count: 4},
		}, nil
	}
	return []repository.CategorySpend{{CategoryPrimary: "FOOD_AND_DRINK", Total: 90, Count: 3}}, nil
}

func fakeTransactions() []repository.Transaction {
	return []repository.Transaction{{
		PlaidTransactionID: "fake-1",
		Name:               "Zebra Secret Merchant",
		Amount:             12.34,
		Date:               time.Date(2026, time.December, 3, 0, 0, 0, 0, time.UTC),
		CategoryPrimary:    "FOOD_AND_DRINK",
	}}
}

func TestParseInsightOutput(t *testing.T) {
	cases := map[string]string{
		"valid":  validModelJSON,
		"fenced": "```json\n" + validModelJSON + "\n```",
		"prose":  "Here is your analysis:\n" + validModelJSON + "\nHope that helps.",
	}
	for name, text := range cases {
		output, err := parseInsightOutput(text)
		if err != nil || output.Summary != "Spending is up." || len(*output.Recommendations) != 1 {
			t.Errorf("%s: output=%+v err=%v", name, output, err)
		}
	}
	for name, text := range map[string]string{
		"truncated":          validModelJSON[:60],
		"missing summary":    `{"recommendations":[]}`,
		"missing recs":       `{"summary":"x"}`,
		"no object":          "sorry",
		"empty summary text": `{"summary":"  ","recommendations":[]}`,
	} {
		if _, err := parseInsightOutput(text); err == nil {
			t.Errorf("%s: expected error", name)
		}
	}
}

func TestGenerateRetriesOnceThenFailsWithoutPanic(t *testing.T) {
	calls := 0
	saved := 0
	deps := runDeps{
		complete: func(context.Context, string) (string, error) {
			calls++
			return validModelJSON[:60], nil
		},
		loadSpend: fakeSpendLoader,
		save:      func(context.Context, repository.Insight) error { saved++; return nil },
		now:       fixedNow,
	}
	err := generate(context.Background(), deps, 1, fakeTransactions())
	if !errors.Is(err, ErrRunFailed) {
		t.Fatalf("err = %v, want ErrRunFailed", err)
	}
	if calls != 2 || saved != 0 {
		t.Fatalf("calls=%d saved=%d, want 2 and 0", calls, saved)
	}
}

func TestGenerateRetrySucceedsOnSecondAttempt(t *testing.T) {
	calls := 0
	var stored repository.Insight
	deps := runDeps{
		complete: func(context.Context, string) (string, error) {
			calls++
			if calls == 1 {
				return "not json", nil
			}
			return "```json\n" + validModelJSON + "\n```", nil
		},
		loadSpend: fakeSpendLoader,
		save:      func(_ context.Context, insight repository.Insight) error { stored = insight; return nil },
		now:       fixedNow,
	}
	if err := generate(context.Background(), deps, 1, fakeTransactions()); err != nil {
		t.Fatalf("generate: %v", err)
	}
	if calls != 2 {
		t.Fatalf("calls = %d, want 2", calls)
	}
	if stored.PeriodStart.Format("2006-01-02") != "2026-12-01" || stored.PeriodEnd.Format("2006-01-02") != "2026-12-31" {
		t.Fatalf("period = %v to %v", stored.PeriodStart, stored.PeriodEnd)
	}
}

func TestStoredTopCategoriesComeFromSQLNotModel(t *testing.T) {
	var stored repository.Insight
	var promptSeen string
	deps := runDeps{
		complete: func(_ context.Context, prompt string) (string, error) {
			promptSeen = prompt
			return validModelJSON, nil
		},
		loadSpend: fakeSpendLoader,
		save:      func(_ context.Context, insight repository.Insight) error { stored = insight; return nil },
		now:       fixedNow,
	}
	if err := generate(context.Background(), deps, 1, fakeTransactions()); err != nil {
		t.Fatalf("generate: %v", err)
	}
	want := []repository.CategorySummary{
		{Category: "FOOD_AND_DRINK", TotalAmount: 120.5, Count: 4},
		{Category: "TRAVEL", TotalAmount: 80, Count: 1},
	}
	if fmt.Sprint(stored.TopCategories) != fmt.Sprint(want) {
		t.Fatalf("top categories = %+v, want %+v", stored.TopCategories, want)
	}
	for _, needle := range []string{"2026-12", "2026-11", "FOOD_AND_DRINK: $120.50", "FOOD_AND_DRINK: $90.00", "TRAVEL: $80.00"} {
		if !strings.Contains(promptSeen, needle) {
			t.Errorf("prompt missing %q", needle)
		}
	}
}

func TestLogsCarryNoPromptNamesOrModelOutput(t *testing.T) {
	var buffer bytes.Buffer
	originalWriter := log.Writer()
	log.SetOutput(&buffer)
	t.Cleanup(func() { log.SetOutput(originalWriter) })

	leakyModelText := "Zebra Secret Merchant leaked in model text, not json"
	deps := runDeps{
		complete:  func(context.Context, string) (string, error) { return leakyModelText, nil },
		loadSpend: fakeSpendLoader,
		save:      func(context.Context, repository.Insight) error { return nil },
		now:       fixedNow,
	}
	err := generate(context.Background(), deps, 7, fakeTransactions())
	logged := buffer.String() + fmt.Sprint(err)
	for _, forbidden := range []string{"Zebra", "Secret Merchant", "leaked", "Spending by category", "Transactions:"} {
		if strings.Contains(logged, forbidden) {
			t.Errorf("log or error contains %q: %s", forbidden, logged)
		}
	}
	if !strings.Contains(buffer.String(), "user=7") || !strings.Contains(buffer.String(), "outcome=failed") ||
		!strings.Contains(buffer.String(), "attempts=2") {
		t.Errorf("log missing expected fields: %s", buffer.String())
	}
}

func TestBuildTrendsZeroFillsAndOrdersAscending(t *testing.T) {
	loader := func(_ context.Context, _ int, month time.Time) ([]repository.CategorySpend, error) {
		if month.Month() == time.November {
			return []repository.CategorySpend{
				{CategoryPrimary: "TRAVEL", Total: 80},
				{CategoryPrimary: "FOOD_AND_DRINK", Total: 120},
			}, nil
		}
		return nil, nil
	}
	trends, err := buildTrends(context.Background(), 1, 3, fixedNow(), loader)
	if err != nil {
		t.Fatalf("buildTrends: %v", err)
	}
	if len(trends.Months) != 3 || trends.Months[0].Month != "2026-10" || trends.Months[2].Month != "2026-12" {
		t.Fatalf("months = %+v", trends.Months)
	}
	if trends.Months[0].Total != 0 || len(trends.Months[0].Categories) != 0 {
		t.Fatalf("october not zero-filled: %+v", trends.Months[0])
	}
	november := trends.Months[1]
	if november.Total != 200 || november.Categories[0].CategoryPrimary != "FOOD_AND_DRINK" {
		t.Fatalf("november = %+v", november)
	}
}

func TestTwoRunsAppendTwoRowsInDatabase(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	email := fmt.Sprintf("insight-run-%d@example.test", time.Now().UnixNano())
	userID, err := repository.CreateUser(ctx, email, "fake-hash", "Fake", "User")
	if err != nil {
		t.Fatalf("create user: %v", err)
	}
	t.Cleanup(func() {
		_, _ = db.DB.ExecContext(context.Background(), `DELETE FROM finsight.users WHERE id = $1`, userID)
	})

	deps := defaultDeps()
	deps.complete = func(context.Context, string) (string, error) { return validModelJSON, nil }
	for run := 0; run < 2; run++ {
		if err := generate(ctx, deps, userID, fakeTransactions()); err != nil {
			t.Fatalf("run %d: %v", run, err)
		}
	}
	var rowCount int
	if err := db.DB.QueryRowContext(ctx, `SELECT COUNT(*) FROM finsight.insights WHERE user_id = $1`, userID).Scan(&rowCount); err != nil {
		t.Fatalf("count: %v", err)
	}
	if rowCount != 2 {
		t.Fatalf("rows = %d, want 2", rowCount)
	}
}
