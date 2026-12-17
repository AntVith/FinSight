package api

import (
	"context"
	"encoding/json"
	"net/http"
	"testing"

	"github.com/AntVith/FinSight/backend/db"
)

func TestInsightRoutesRequireBearer(t *testing.T) {
	harness, _, _, _ := newBudgetsHarness(t)
	for _, path := range []string{"/api/insights/history", "/api/insights/trends"} {
		if code := harness.do(http.MethodGet, path, "", "").Code; code != http.StatusUnauthorized {
			t.Errorf("GET %s without token = %d, want 401", path, code)
		}
	}
}

func TestInsightTrendsValidationAndShape(t *testing.T) {
	harness, tokenA, _, _ := newBudgetsHarness(t)
	for _, query := range []string{"months=0", "months=99", "months=abc"} {
		if code := harness.do(http.MethodGet, "/api/insights/trends?"+query, tokenA, "").Code; code != http.StatusBadRequest {
			t.Errorf("trends?%s = %d, want 400", query, code)
		}
	}
	recorder := harness.do(http.MethodGet, "/api/insights/trends?months=3", tokenA, "")
	if recorder.Code != http.StatusOK {
		t.Fatalf("trends = %d", recorder.Code)
	}
	var body struct {
		Months []struct {
			Month      string            `json:"month"`
			Categories []json.RawMessage `json:"categories"`
			Total      float64           `json:"total"`
		} `json:"months"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if len(body.Months) != 3 || body.Months[0].Month >= body.Months[1].Month || body.Months[1].Month >= body.Months[2].Month {
		t.Fatalf("months not 3 ascending: %+v", body.Months)
	}
	if body.Months[0].Categories == nil {
		t.Fatal("categories must be an empty array, not null")
	}
}

func TestInsightHistoryNewestFirstIsolatedAndLimited(t *testing.T) {
	harness, tokenA, tokenB, userA := newBudgetsHarness(t)
	ctx := context.Background()
	insert := func(userID int, summary string, month string) {
		_, err := db.DB.ExecContext(ctx, `
			INSERT INTO finsight.insights (user_id, summary, top_categories, anomalies, recommendations, period_start, period_end)
			VALUES ($1, $2, '[]', '[]', '[]', $3::date, ($3::date + interval '1 month - 1 day')::date)
		`, userID, summary, month)
		if err != nil {
			t.Fatalf("insert insight: %v", err)
		}
	}
	insert(userA, "older", "2026-10-01")
	insert(userA, "newer", "2026-11-01")

	type item struct {
		Summary     string `json:"summary"`
		PeriodStart string `json:"period_start"`
	}
	fetch := func(token, query string) (int, []item) {
		recorder := harness.do(http.MethodGet, "/api/insights/history"+query, token, "")
		var items []item
		_ = json.Unmarshal(recorder.Body.Bytes(), &items)
		return recorder.Code, items
	}

	code, items := fetch(tokenA, "")
	if code != http.StatusOK || len(items) != 2 || items[0].Summary != "newer" || items[0].PeriodStart != "2026-11-01" {
		t.Fatalf("history = %d %+v", code, items)
	}
	if _, limited := fetch(tokenA, "?limit=1"); len(limited) != 1 {
		t.Fatalf("limit=1 returned %d", len(limited))
	}
	if code, _ := fetch(tokenA, "?limit=99"); code != http.StatusBadRequest {
		t.Fatalf("limit=99 = %d, want 400", code)
	}
	if code, other := fetch(tokenB, ""); code != http.StatusOK || len(other) != 0 {
		t.Fatalf("other user sees %d rows (code %d)", len(other), code)
	}
}
