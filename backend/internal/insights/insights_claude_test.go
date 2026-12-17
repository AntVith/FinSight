package insights

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"

	"github.com/AntVith/FinSight/backend/db/repository"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (fn roundTripFunc) RoundTrip(request *http.Request) (*http.Response, error) {
	return fn(request)
}

// stubClaude swaps the default transport (used by callClaude's zero-value
// client) for the duration of one test and records the outgoing request.
func stubClaude(t *testing.T, handler roundTripFunc) {
	t.Helper()
	original := http.DefaultTransport
	http.DefaultTransport = handler
	t.Cleanup(func() { http.DefaultTransport = original })
}

func jsonResponse(status int, body string) *http.Response {
	return &http.Response{
		StatusCode: status,
		Header:     http.Header{"Content-Type": []string{"application/json"}},
		Body:       io.NopCloser(strings.NewReader(body)),
	}
}

func TestBuildPromptListsEveryTransaction(t *testing.T) {
	transactions := []repository.Transaction{
		{Date: time.Date(2025, 3, 4, 0, 0, 0, 0, time.UTC), Name: "Coffee Shop", Amount: 4.5, CategoryPrimary: "FOOD_AND_DRINK", Pending: false},
		{Date: time.Date(2025, 3, 5, 0, 0, 0, 0, time.UTC), Name: "Transit", Amount: 12, CategoryPrimary: "TRANSPORTATION", Pending: true},
	}
	currentMonth := time.Date(2025, 3, 1, 0, 0, 0, 0, time.UTC)
	prompt := buildPrompt(transactions, currentMonth, nil, currentMonth.AddDate(0, -1, 0),
		[]repository.CategorySpend{{CategoryPrimary: "TRAVEL", Total: 80, Count: 1}})

	for _, want := range []string{
		"Start your response with { and end with }.",
		"- 2025-03-04 | Coffee Shop | $4.50 | FOOD_AND_DRINK | pending: false",
		"- 2025-03-05 | Transit | $12.00 | TRANSPORTATION | pending: true",
		"Spending by category, 2025-03 (month to date):\n- no spending recorded",
		"Spending by category, 2025-02 (full month):\n- TRAVEL: $80.00",
	} {
		if !strings.Contains(prompt, want) {
			t.Fatalf("prompt missing %q", want)
		}
	}
}

func TestGenerateInsightSkipsEmptyLedger(t *testing.T) {
	stubClaude(t, func(*http.Request) (*http.Response, error) {
		t.Fatal("no request expected for an empty ledger")
		return nil, nil
	})
	if err := GenerateInsight(context.Background(), 1, nil); err != nil {
		t.Fatalf("expected nil, got %v", err)
	}
}

func TestGenerateInsightWrapsClaudeFailure(t *testing.T) {
	t.Setenv("CLAUDE_API_KEY", "")
	mock := useMockDB(t)
	for range 2 {
		mock.ExpectQuery(`FROM finsight\.transactions`).WillReturnRows(sqlmock.NewRows([]string{"category", "sum", "count"}))
	}
	err := GenerateInsight(context.Background(), 1, []repository.Transaction{{Name: "x"}})
	if !errors.Is(err, ErrRunFailed) || !strings.Contains(err.Error(), "model call") {
		t.Fatalf("expected wrapped Claude error, got %v", err)
	}
}

func TestCallClaudeRequiresAPIKey(t *testing.T) {
	t.Setenv("CLAUDE_API_KEY", "")
	if _, err := callClaude(context.Background(), "prompt"); err == nil {
		t.Fatal("expected error when CLAUDE_API_KEY is unset")
	}
}

func TestCallClaudeParsesSuccessfulResponse(t *testing.T) {
	t.Setenv("CLAUDE_API_KEY", "test-key-not-real")
	t.Setenv("CLAUDE_MODEL", "")
	var sawModel, sawKey bool
	stubClaude(t, func(request *http.Request) (*http.Response, error) {
		body, _ := io.ReadAll(request.Body)
		sawModel = strings.Contains(string(body), "claude-sonnet-4-20250514")
		sawKey = request.Header.Get("x-api-key") == "test-key-not-real"
		return jsonResponse(http.StatusOK, `{"content":[{"text":"{\"summary\":\"ok\",\"recommendations\":[\"save\"]}"}]}`), nil
	})

	text, err := callClaude(context.Background(), "prompt")
	if err != nil {
		t.Fatalf("callClaude: %v", err)
	}
	if !strings.Contains(text, `"summary":"ok"`) {
		t.Fatalf("unexpected text: %q", text)
	}
	if !sawModel || !sawKey {
		t.Fatalf("expected default model and api key header, model=%v key=%v", sawModel, sawKey)
	}
}

func TestCallClaudeHonoursModelOverride(t *testing.T) {
	t.Setenv("CLAUDE_API_KEY", "test-key-not-real")
	t.Setenv("CLAUDE_MODEL", "custom-model")
	var sawOverride bool
	stubClaude(t, func(request *http.Request) (*http.Response, error) {
		body, _ := io.ReadAll(request.Body)
		sawOverride = strings.Contains(string(body), "custom-model")
		return jsonResponse(http.StatusOK, `{"content":[{"text":"{}"}]}`), nil
	})
	if _, err := callClaude(context.Background(), "prompt"); err != nil {
		t.Fatalf("callClaude: %v", err)
	}
	if !sawOverride {
		t.Fatal("expected CLAUDE_MODEL to be sent")
	}
}

func TestCallClaudeFailureModes(t *testing.T) {
	cases := map[string]roundTripFunc{
		"transport error": func(*http.Request) (*http.Response, error) {
			return nil, errors.New("network down")
		},
		"non-200 status": func(*http.Request) (*http.Response, error) {
			return jsonResponse(http.StatusTooManyRequests, `{"error":"slow down"}`), nil
		},
		"undecodable body": func(*http.Request) (*http.Response, error) {
			return jsonResponse(http.StatusOK, `not json`), nil
		},
		"empty content": func(*http.Request) (*http.Response, error) {
			return jsonResponse(http.StatusOK, `{"content":[]}`), nil
		},
	}
	for name, handler := range cases {
		t.Run(name, func(t *testing.T) {
			t.Setenv("CLAUDE_API_KEY", "test-key-not-real")
			stubClaude(t, handler)
			if _, err := callClaude(context.Background(), "prompt"); err == nil {
				t.Fatal("expected an error")
			}
		})
	}
}

// A nil context makes http.NewRequestWithContext fail, which is the only way to reach that branch.
func TestCallClaudeRejectsInvalidContext(t *testing.T) {
	t.Setenv("CLAUDE_API_KEY", "test-key-not-real")
	if _, err := callClaude(nil, "prompt"); err == nil {
		t.Fatal("expected request construction error")
	}
}
