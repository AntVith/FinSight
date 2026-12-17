package api

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/AntVith/FinSight/backend/db"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
	"github.com/AntVith/FinSight/backend/internal/testdb"
)

type budgetsTestHarness struct {
	router http.Handler
}

func newBudgetsHarness(t *testing.T) (*budgetsTestHarness, string, string, int) {
	t.Helper()
	testdb.Open(t)
	t.Setenv("JWT_SECRET", strings.Repeat("t", 40))
	authService, err := finsightAuth.NewFromEnv()
	if err != nil {
		t.Fatalf("auth service: %v", err)
	}
	register := func(label string) (string, int) {
		email := fmt.Sprintf("%s-%d@example.test", label, time.Now().UnixNano())
		token, _, _, userID, err := authService.Register(context.Background(), email, "fake-password-123", "Fake", "User")
		if err != nil {
			t.Fatalf("register: %v", err)
		}
		t.Cleanup(func() {
			_, _ = db.DB.ExecContext(context.Background(), `DELETE FROM finsight.users WHERE id = $1`, userID)
		})
		return token, userID
	}
	tokenA, userA := register("api-a")
	tokenB, _ := register("api-b")
	return &budgetsTestHarness{router: NewRouter(authService)}, tokenA, tokenB, userA
}

func (h *budgetsTestHarness) do(method, path, token, body string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(method, path, strings.NewReader(body))
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	recorder := httptest.NewRecorder()
	h.router.ServeHTTP(recorder, request)
	return recorder
}

func TestBudgetsRoutesRequireBearer(t *testing.T) {
	harness, _, _, _ := newBudgetsHarness(t)
	for _, route := range [][2]string{
		{http.MethodGet, "/api/budgets"},
		{http.MethodPut, "/api/budgets/FOOD_AND_DRINK"},
		{http.MethodDelete, "/api/budgets/FOOD_AND_DRINK"},
	} {
		if code := harness.do(route[0], route[1], "", `{"monthly_limit":1}`).Code; code != http.StatusUnauthorized {
			t.Errorf("%s %s without token = %d, want 401", route[0], route[1], code)
		}
	}
}

func TestBudgetsLifecycleAndIsolation(t *testing.T) {
	harness, tokenA, tokenB, userA := newBudgetsHarness(t)

	if code := harness.do(http.MethodPut, "/api/budgets/FOOD_AND_DRINK", tokenA, `{"monthly_limit":400}`).Code; code != http.StatusOK {
		t.Fatalf("first put = %d", code)
	}
	if code := harness.do(http.MethodPut, "/api/budgets/FOOD_AND_DRINK", tokenA, `{"monthly_limit":500}`).Code; code != http.StatusOK {
		t.Fatalf("second put = %d", code)
	}

	for _, badBody := range []string{`{"monthly_limit":0}`, `{"monthly_limit":-3}`, `{"monthly_limit":"abc"}`, `{}`} {
		if code := harness.do(http.MethodPut, "/api/budgets/TRAVEL", tokenA, badBody).Code; code != http.StatusBadRequest {
			t.Errorf("put %s = %d, want 400", badBody, code)
		}
	}
	if code := harness.do(http.MethodPut, "/api/budgets/lowercase", tokenA, `{"monthly_limit":5}`).Code; code != http.StatusBadRequest {
		t.Errorf("malformed category = %d, want 400", code)
	}

	type summaryShape struct {
		Month   string `json:"month"`
		Budgets []struct {
			CategoryPrimary string  `json:"category_primary"`
			MonthlyLimit    float64 `json:"monthly_limit"`
		} `json:"budgets"`
	}
	read := func(token string) summaryShape {
		response := harness.do(http.MethodGet, "/api/budgets?month=2026-11", token, "")
		if response.Code != http.StatusOK {
			t.Fatalf("get = %d", response.Code)
		}
		var summary summaryShape
		if err := json.Unmarshal(response.Body.Bytes(), &summary); err != nil {
			t.Fatalf("decode: %v", err)
		}
		return summary
	}

	summaryA := read(tokenA)
	if summaryA.Month != "2026-11" || len(summaryA.Budgets) != 1 || summaryA.Budgets[0].MonthlyLimit != 500 {
		t.Fatalf("user A summary = %+v", summaryA)
	}
	if summaryB := read(tokenB); len(summaryB.Budgets) != 0 {
		t.Fatalf("user B sees user A budgets: %+v", summaryB)
	}
	if code := harness.do(http.MethodDelete, "/api/budgets/FOOD_AND_DRINK", tokenB, "").Code; code != http.StatusNotFound {
		t.Fatalf("user B delete of A's budget = %d, want 404", code)
	}
	if code := harness.do(http.MethodGet, "/api/budgets?month=bad", tokenA, "").Code; code != http.StatusBadRequest {
		t.Fatalf("bad month = %d, want 400", code)
	}

	var itemID int
	if err := db.DB.QueryRow(`
		INSERT INTO finsight.items (user_id, plaid_item_id, plaid_access_token, institution_name)
		VALUES ($1, $2, $3, 'Fake Bank') RETURNING id`,
		userA, fmt.Sprintf("fake-item-%d", time.Now().UnixNano()), fmt.Sprintf("fake-token-%d", time.Now().UnixNano()),
	).Scan(&itemID); err != nil {
		t.Fatalf("item: %v", err)
	}
	for index, amount := range []float64{120.25, 30} {
		if _, err := db.DB.Exec(`
			INSERT INTO finsight.transactions (item_id, user_id, plaid_transaction_id, amount, date, name, category_primary)
			VALUES ($1, $2, $3, $4, '2026-11-12', 'Fake merchant', 'FOOD_AND_DRINK')`,
			itemID, userA, fmt.Sprintf("api-tx-%d-%d", index, time.Now().UnixNano()), amount); err != nil {
			t.Fatalf("transaction: %v", err)
		}
	}
	spentResponse := harness.do(http.MethodGet, "/api/budgets?month=2026-11", tokenA, "")
	var spentSummary struct {
		Budgets []struct {
			Spent  float64 `json:"spent"`
			Status string  `json:"status"`
		} `json:"budgets"`
	}
	if err := json.Unmarshal(spentResponse.Body.Bytes(), &spentSummary); err != nil || len(spentSummary.Budgets) != 1 {
		t.Fatalf("decode spent: %v", err)
	}
	if spentSummary.Budgets[0].Spent != 150.25 || spentSummary.Budgets[0].Status != "ok" {
		t.Fatalf("spent summary = %+v", spentSummary.Budgets[0])
	}

	if code := harness.do(http.MethodDelete, "/api/budgets/FOOD_AND_DRINK", tokenA, "").Code; code != http.StatusNoContent {
		t.Fatalf("delete = %d, want 204", code)
	}
	if got := read(tokenA); len(got.Budgets) != 0 {
		t.Fatalf("budget still listed after delete: %+v", got)
	}
	if code := harness.do(http.MethodDelete, "/api/budgets/FOOD_AND_DRINK", tokenA, "").Code; code != http.StatusNotFound {
		t.Fatalf("second delete = %d, want 404", code)
	}
}
