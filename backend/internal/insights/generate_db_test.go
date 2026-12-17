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

const claudeInsightJSON = `{"content":[{"text":"{\"summary\":\"Fake summary.\",\"anomalies\":[],\"recommendations\":[\"Save more\"]}"}]}`

var spendColumns = []string{"category", "sum", "count"}

func TestGenerateInsightInsertsModelOutputForUser(t *testing.T) {
	t.Setenv("CLAUDE_API_KEY", "test-key-not-real")
	stubClaude(t, func(*http.Request) (*http.Response, error) {
		return jsonResponse(http.StatusOK, claudeInsightJSON), nil
	})
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.transactions`).
		WillReturnRows(sqlmock.NewRows(spendColumns).AddRow("FOOD_AND_DRINK", 12.5, 1))
	mock.ExpectQuery(`FROM finsight\.transactions`).WillReturnRows(sqlmock.NewRows(spendColumns))
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.insights`).
		WithArgs(
			7,
			"Fake summary.",
			[]byte(`[{"category":"FOOD_AND_DRINK","total_amount":12.5,"count":1}]`),
			[]byte(`[]`),
			[]byte(`["Save more"]`),
			sqlmock.AnyArg(),
			sqlmock.AnyArg(),
		).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectExec(`DELETE FROM finsight\.insights`).WillReturnResult(sqlmock.NewResult(0, 0))
	mock.ExpectCommit()

	if err := GenerateInsight(context.Background(), 7, fakeLedger); err != nil {
		t.Fatalf("GenerateInsight: %v", err)
	}
}

func TestGenerateInsightWrapsSaveFailure(t *testing.T) {
	t.Setenv("CLAUDE_API_KEY", "test-key-not-real")
	stubClaude(t, func(*http.Request) (*http.Response, error) {
		return jsonResponse(http.StatusOK, claudeInsightJSON), nil
	})
	boom := errors.New("write failed")
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.transactions`).WillReturnRows(sqlmock.NewRows(spendColumns))
	mock.ExpectQuery(`FROM finsight\.transactions`).WillReturnRows(sqlmock.NewRows(spendColumns))
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO finsight\.insights`).WillReturnError(boom)
	mock.ExpectRollback()

	err := GenerateInsight(context.Background(), 7, fakeLedger)
	if !errors.Is(err, boom) || !strings.Contains(err.Error(), "save insight") {
		t.Fatalf("expected wrapped save error, got %v", err)
	}
}

func TestGenerateWrapsSpendLoadFailures(t *testing.T) {
	boom := errors.New("spend failed")
	for name, failOn := range map[string]int{"current month": 1, "prior month": 2} {
		t.Run(name, func(t *testing.T) {
			calls := 0
			deps := runDeps{
				complete: func(context.Context, string) (string, error) {
					t.Fatal("model must not be called when spend load fails")
					return "", nil
				},
				loadSpend: func(context.Context, int, time.Time) ([]repository.CategorySpend, error) {
					calls++
					if calls == failOn {
						return nil, boom
					}
					return nil, nil
				},
				save: func(context.Context, repository.Insight) error { return nil },
				now:  fixedNow,
			}
			err := generate(context.Background(), deps, 1, fakeLedger)
			if !errors.Is(err, boom) || !strings.Contains(err.Error(), name) {
				t.Fatalf("expected wrapped %s error, got %v", name, err)
			}
		})
	}
}

func TestGenerateSkipsEmptyLedgerWithoutSideEffects(t *testing.T) {
	deps := runDeps{
		complete: func(context.Context, string) (string, error) {
			t.Fatal("unexpected model call")
			return "", nil
		},
		loadSpend: func(context.Context, int, time.Time) ([]repository.CategorySpend, error) {
			t.Fatal("unexpected spend load")
			return nil, nil
		},
		save: func(context.Context, repository.Insight) error {
			t.Fatal("unexpected save")
			return nil
		},
		now: fixedNow,
	}
	if err := generate(context.Background(), deps, 1, nil); err != nil {
		t.Fatalf("expected nil, got %v", err)
	}
}

func TestGenerateWrapsSaveFailureFromDeps(t *testing.T) {
	boom := errors.New("save failed")
	deps := runDeps{
		complete:  func(context.Context, string) (string, error) { return validModelJSON, nil },
		loadSpend: fakeSpendLoader,
		save:      func(context.Context, repository.Insight) error { return boom },
		now:       fixedNow,
	}
	if err := generate(context.Background(), deps, 1, fakeLedger); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped save error, got %v", err)
	}
}

func TestBuildTrendsWrapsLoadFailureAndBuildTrendsUsesDatabase(t *testing.T) {
	boom := errors.New("load failed")
	_, err := buildTrends(context.Background(), 1, 2, fixedNow(), func(context.Context, int, time.Time) ([]repository.CategorySpend, error) {
		return nil, boom
	})
	if !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}

	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.transactions`).
		WillReturnRows(sqlmock.NewRows(spendColumns).AddRow("TRAVEL", 40.0, 1))
	trends, err := BuildTrends(context.Background(), 1, 1, fixedNow())
	if err != nil || len(trends.Months) != 1 || trends.Months[0].Total != 40 {
		t.Fatalf("trends = %+v, err = %v", trends, err)
	}
}
