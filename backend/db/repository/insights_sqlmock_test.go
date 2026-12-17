package repository

import (
	"context"
	"encoding/json"
	"errors"
	"math"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestInsertInsightSerializesJSONColumnsAndTrims(t *testing.T) {
	mock := useMockDB(t)
	start := time.Date(2026, 3, 1, 0, 0, 0, 0, time.UTC)
	end := time.Date(2026, 3, 31, 0, 0, 0, 0, time.UTC)
	insight := Insight{
		UserID:          2,
		Summary:         "Fake summary.",
		TopCategories:   []CategorySummary{{Category: "FOOD_AND_DRINK", TotalAmount: 12.5, Count: 2}},
		Anomalies:       []Anomaly{{TransactionID: "fake-txn-1", Name: "Test Merchant", Amount: 99, Reason: "large"}},
		Recommendations: []string{"Cook at home"},
		PeriodStart:     start,
		PeriodEnd:       end,
	}
	categories, _ := json.Marshal(insight.TopCategories)
	anomalies, _ := json.Marshal(insight.Anomalies)
	recommendations, _ := json.Marshal(insight.Recommendations)
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.insights`).
		WithArgs(2, "Fake summary.", categories, anomalies, recommendations, start, end).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectExec(`DELETE FROM finsight\.insights`).
		WithArgs(2, InsightRetention).
		WillReturnResult(sqlmock.NewResult(0, 3))
	mock.ExpectCommit()

	if err := InsertInsight(context.Background(), insight); err != nil {
		t.Fatalf("InsertInsight: %v", err)
	}
}

func TestInsertInsightFailureModes(t *testing.T) {
	boom := errors.New("boom")
	cases := map[string]struct {
		arrange func(mock sqlmock.Sqlmock)
		want    string
	}{
		"begin fails": {
			arrange: func(mock sqlmock.Sqlmock) { mock.ExpectBegin().WillReturnError(boom) },
			want:    "begin",
		},
		"insert fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`INSERT INTO finsight\.insights`).WillReturnError(boom)
				mock.ExpectRollback()
			},
			want: "insert:",
		},
		"trim fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`INSERT INTO finsight\.insights`).WillReturnResult(sqlmock.NewResult(1, 1))
				mock.ExpectExec(`DELETE FROM finsight\.insights`).WillReturnError(boom)
				mock.ExpectRollback()
			},
			want: "trim history",
		},
		"commit fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectBegin()
				mock.ExpectExec(`INSERT INTO finsight\.insights`).WillReturnResult(sqlmock.NewResult(1, 1))
				mock.ExpectExec(`DELETE FROM finsight\.insights`).WillReturnResult(sqlmock.NewResult(0, 0))
				mock.ExpectCommit().WillReturnError(boom)
			},
			want: "commit",
		},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			mock := useMockDB(t)
			testCase.arrange(mock)
			err := InsertInsight(context.Background(), Insight{UserID: 2})
			if !errors.Is(err, boom) || !strings.Contains(err.Error(), testCase.want) {
				t.Fatalf("expected wrapped %q error, got %v", testCase.want, err)
			}
		})
	}
}

func TestListInsightHistoryMapsRowsAndWrapsErrors(t *testing.T) {
	columns := []string{"id", "period_start", "period_end", "summary", "created_at"}
	start := time.Date(2026, 3, 1, 0, 0, 0, 0, time.UTC)
	end := time.Date(2026, 3, 31, 0, 0, 0, 0, time.UTC)

	t.Run("rows", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.insights\s+WHERE user_id`).WithArgs(2, 24).
			WillReturnRows(sqlmock.NewRows(columns).AddRow(5, start, end, "Fake summary.", start))
		history, err := ListInsightHistory(context.Background(), 2, 24)
		if err != nil || len(history) != 1 || history[0].ID != 5 || history[0].Summary != "Fake summary." {
			t.Fatalf("unexpected history: %+v, %v", history, err)
		}
	})
	t.Run("query fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.insights`).WillReturnError(errors.New("boom"))
		if _, err := ListInsightHistory(context.Background(), 2, 24); err == nil || !strings.Contains(err.Error(), "list insight history") {
			t.Fatalf("expected wrapped error, got %v", err)
		}
	})
	t.Run("scan fails", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.insights`).
			WillReturnRows(sqlmock.NewRows(columns).AddRow("not-an-int", start, end, "s", start))
		if _, err := ListInsightHistory(context.Background(), 2, 24); err == nil || !strings.Contains(err.Error(), "scan") {
			t.Fatalf("expected scan error, got %v", err)
		}
	})
	t.Run("rows error", func(t *testing.T) {
		mock := useMockDB(t)
		mock.ExpectQuery(`FROM finsight\.insights`).
			WillReturnRows(sqlmock.NewRows(columns).AddRow(5, start, end, "s", start).RowError(0, errors.New("boom")))
		if _, err := ListInsightHistory(context.Background(), 2, 24); err == nil {
			t.Fatal("expected rows error")
		}
	})
}

var insightColumns = []string{"id", "user_id", "summary", "top_categories", "anomalies", "recommendations", "period_start", "period_end", "created_at", "updated_at"}

func TestGetInsightByUserIDDecodesJSONColumns(t *testing.T) {
	mock := useMockDB(t)
	created := time.Date(2025, 3, 4, 0, 0, 0, 0, time.UTC)
	mock.ExpectQuery(`FROM finsight\.insights\s+WHERE user_id`).
		WithArgs(2).
		WillReturnRows(sqlmock.NewRows(insightColumns).AddRow(
			4, 2, "Fake summary.",
			[]byte(`[{"category":"FOOD_AND_DRINK","total_amount":12.5,"count":2}]`),
			[]byte(`[{"transaction_id":"fake-txn-1","name":"Test Merchant","amount":99,"reason":"large"}]`),
			[]byte(`["Cook at home"]`),
			created, created, created, created))

	insight, err := GetInsightByUserID(context.Background(), 2)
	if err != nil {
		t.Fatalf("GetInsightByUserID: %v", err)
	}
	if insight == nil || insight.ID != 4 || insight.Summary != "Fake summary." {
		t.Fatalf("unexpected insight: %+v", insight)
	}
	if len(insight.TopCategories) != 1 || insight.TopCategories[0].TotalAmount != 12.5 || insight.TopCategories[0].Count != 2 {
		t.Fatalf("unexpected categories: %+v", insight.TopCategories)
	}
	if len(insight.Anomalies) != 1 || insight.Anomalies[0].TransactionID != "fake-txn-1" {
		t.Fatalf("unexpected anomalies: %+v", insight.Anomalies)
	}
	if len(insight.Recommendations) != 1 || insight.Recommendations[0] != "Cook at home" {
		t.Fatalf("unexpected recommendations: %+v", insight.Recommendations)
	}
}

func TestGetInsightByUserIDMissingReturnsNil(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.insights`).WillReturnRows(sqlmock.NewRows(insightColumns))
	insight, err := GetInsightByUserID(context.Background(), 2)
	if err != nil || insight != nil {
		t.Fatalf("expected nil, nil; got %+v, %v", insight, err)
	}
}

func TestGetInsightByUserIDFailureModes(t *testing.T) {
	now := time.Now()
	valid := []byte(`[]`)
	cases := map[string]struct {
		arrange func(mock sqlmock.Sqlmock)
		want    string
	}{
		"query fails": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.insights`).WillReturnError(errors.New("boom"))
			},
			want: "querying insight",
		},
		"bad categories": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.insights`).WillReturnRows(sqlmock.NewRows(insightColumns).
					AddRow(1, 2, "s", []byte(`{`), valid, valid, now, now, now, now))
			},
			want: "top categories",
		},
		"bad anomalies": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.insights`).WillReturnRows(sqlmock.NewRows(insightColumns).
					AddRow(1, 2, "s", valid, []byte(`{`), valid, now, now, now, now))
			},
			want: "anomalies",
		},
		"bad recommendations": {
			arrange: func(mock sqlmock.Sqlmock) {
				mock.ExpectQuery(`FROM finsight\.insights`).WillReturnRows(sqlmock.NewRows(insightColumns).
					AddRow(1, 2, "s", valid, valid, []byte(`{`), now, now, now, now))
			},
			want: "recommendations",
		},
	}
	for name, testCase := range cases {
		t.Run(name, func(t *testing.T) {
			mock := useMockDB(t)
			testCase.arrange(mock)
			_, err := GetInsightByUserID(context.Background(), 2)
			if err == nil || !strings.Contains(err.Error(), testCase.want) {
				t.Fatalf("expected error containing %q, got %v", testCase.want, err)
			}
		})
	}
}

func TestInsertInsightRejectsUnserializableColumns(t *testing.T) {
	nan := math.NaN()
	cases := map[string]Insight{
		"top categories": {UserID: 2, TopCategories: []CategorySummary{{Category: "FAKE", TotalAmount: nan}}},
		"anomalies":      {UserID: 2, Anomalies: []Anomaly{{TransactionID: "fake-txn", Amount: nan}}},
	}
	for name, insight := range cases {
		t.Run(name, func(t *testing.T) {
			// No Exec is expected: marshaling must fail before the database is touched.
			useMockDB(t)
			if err := InsertInsight(context.Background(), insight); err == nil || !strings.Contains(err.Error(), "marshal") {
				t.Fatalf("expected marshaling error, got %v", err)
			}
		})
	}
}
