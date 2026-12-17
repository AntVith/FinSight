package insights

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
)

// useMockDB swaps the package-level db.DB for a sqlmock handle and restores it on cleanup.
func useMockDB(t *testing.T) sqlmock.Sqlmock {
	t.Helper()
	mockDB, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("sqlmock.New: %v", err)
	}
	previous := db.DB
	db.DB = mockDB
	t.Cleanup(func() {
		db.DB = previous
		if err := mock.ExpectationsWereMet(); err != nil {
			t.Errorf("unmet sqlmock expectations: %v", err)
		}
		_ = mockDB.Close()
	})
	return mock
}

var fakeLedger = []repository.Transaction{
	{Date: time.Date(2025, 3, 4, 0, 0, 0, 0, time.UTC), Name: "Test Merchant", Amount: 12.5, CategoryPrimary: "FOOD_AND_DRINK"},
}

const claudeInsightJSON = `{"content":[{"text":"{\"summary\":\"Fake summary.\",\"top_categories\":[{\"category\":\"FOOD_AND_DRINK\",\"total_amount\":12.5,\"count\":1}],\"anomalies\":[],\"recommendations\":[\"Save more\"]}"}]}`

func TestGenerateInsightUpsertsModelOutputForUser(t *testing.T) {
	t.Setenv("CLAUDE_API_KEY", "test-key-not-real")
	stubClaude(t, func(*http.Request) (*http.Response, error) {
		return jsonResponse(http.StatusOK, claudeInsightJSON), nil
	})
	mock := useMockDB(t)
	mock.ExpectExec(`INSERT INTO finsight\.insights .* ON CONFLICT \(user_id\) DO UPDATE`).
		WithArgs(
			7,
			"Fake summary.",
			[]byte(`[{"category":"FOOD_AND_DRINK","total_amount":12.5,"count":1}]`),
			[]byte(`[]`),
			[]byte(`["Save more"]`),
		).
		WillReturnResult(sqlmock.NewResult(1, 1))

	if err := GenerateInsight(context.Background(), 7, fakeLedger); err != nil {
		t.Fatalf("GenerateInsight: %v", err)
	}
}

func TestGenerateInsightWrapsUpsertFailure(t *testing.T) {
	t.Setenv("CLAUDE_API_KEY", "test-key-not-real")
	stubClaude(t, func(*http.Request) (*http.Response, error) {
		return jsonResponse(http.StatusOK, claudeInsightJSON), nil
	})
	boom := errors.New("write failed")
	mock := useMockDB(t)
	mock.ExpectExec(`INSERT INTO finsight\.insights`).WillReturnError(boom)

	err := GenerateInsight(context.Background(), 7, fakeLedger)
	if !errors.Is(err, boom) || !strings.Contains(err.Error(), "error saving insight") {
		t.Fatalf("expected wrapped save error, got %v", err)
	}
}
