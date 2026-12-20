package repository_test

import (
	"context"
	"os"
	"strconv"
	"testing"
	"time"

	"github.com/AntVith/FinSight/backend/db"
	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/testdb"
)

func insertFakeInsight(t *testing.T, userID int, summary string, month time.Time, createdAt time.Time) {
	t.Helper()
	_, err := db.DB.ExecContext(context.Background(), `
		INSERT INTO finsight.insights
			(user_id, summary, top_categories, anomalies, recommendations, period_start, period_end, created_at)
		VALUES ($1, $2, '[]', '[]', '[]', $3::date, ($3::date + interval '1 month - 1 day')::date, $4)
	`, userID, summary, month, createdAt)
	if err != nil {
		t.Fatalf("insert insight: %v", err)
	}
}

func insightCount(t *testing.T, userID int) int {
	t.Helper()
	var count int
	if err := db.DB.QueryRowContext(context.Background(),
		`SELECT COUNT(*) FROM finsight.insights WHERE user_id = $1`, userID).Scan(&count); err != nil {
		t.Fatalf("count insights: %v", err)
	}
	return count
}

func TestInsertInsightAppendsAndTrimsToTwelve(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	userID, _ := createFakeUserWithItem(t, "insight-retention")

	base := time.Date(2026, time.January, 1, 0, 0, 0, 0, time.UTC)
	for index := 0; index < 12; index++ {
		insertFakeInsight(t, userID, "old", base, base.Add(time.Duration(index)*time.Hour))
	}
	if err := repository.InsertInsight(ctx, repository.Insight{
		UserID: userID, Summary: "newest", PeriodStart: base, PeriodEnd: base.AddDate(0, 1, -1),
	}); err != nil {
		t.Fatalf("insert: %v", err)
	}
	if got := insightCount(t, userID); got != 12 {
		t.Fatalf("rows = %d, want 12", got)
	}
	var oldestSurvivor time.Time
	if err := db.DB.QueryRowContext(ctx,
		`SELECT MIN(created_at) FROM finsight.insights WHERE user_id = $1`, userID).Scan(&oldestSurvivor); err != nil {
		t.Fatalf("min: %v", err)
	}
	if !oldestSurvivor.After(base) {
		t.Fatalf("oldest row survived: %v", oldestSurvivor)
	}
	latest, err := repository.GetInsightByUserID(ctx, userID)
	if err != nil || latest == nil || latest.Summary != "newest" {
		t.Fatalf("latest = %+v, %v", latest, err)
	}
}

func TestListInsightHistoryNewestFirstEveryRunIsolatedAndLimited(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	userID, _ := createFakeUserWithItem(t, "history-a")
	otherUserID, _ := createFakeUserWithItem(t, "history-b")

	november := time.Date(2026, time.November, 1, 0, 0, 0, 0, time.UTC)
	december := time.Date(2026, time.December, 1, 0, 0, 0, 0, time.UTC)
	october := time.Date(2026, time.October, 1, 0, 0, 0, 0, time.UTC)
	insertFakeInsight(t, userID, "october", october, october)
	insertFakeInsight(t, userID, "november early", november, november.Add(time.Hour))
	insertFakeInsight(t, userID, "november late", november, november.Add(48*time.Hour))
	insertFakeInsight(t, userID, "december", december, december)
	insertFakeInsight(t, otherUserID, "someone else", december, december)

	history, err := repository.ListInsightHistory(ctx, userID, 24)
	if err != nil {
		t.Fatalf("history: %v", err)
	}
	got := []string{}
	for _, entry := range history {
		got = append(got, entry.Summary)
	}
	want := []string{"december", "november late", "november early", "october"}
	if len(got) != 4 || got[0] != want[0] || got[1] != want[1] || got[2] != want[2] || got[3] != want[3] {
		t.Fatalf("history = %v, want %v", got, want)
	}

	limited, err := repository.ListInsightHistory(ctx, userID, 2)
	if err != nil || len(limited) != 2 {
		t.Fatalf("limited = %d, %v", len(limited), err)
	}
}

func TestInsightMigrationIsIdempotentAndBackfills(t *testing.T) {
	testdb.Open(t)
	ctx := context.Background()
	userID, _ := createFakeUserWithItem(t, "migration")
	insertFakeInsight(t, userID, "legacy", time.Date(2026, time.March, 1, 0, 0, 0, 0, time.UTC),
		time.Date(2026, time.March, 14, 9, 0, 0, 0, time.UTC))

	migrationSQL, err := os.ReadFile("../migrations/005_insight_history.sql")
	if err != nil {
		t.Fatalf("read migration: %v", err)
	}
	if _, err := db.DB.ExecContext(ctx, `
		ALTER TABLE finsight.insights ALTER COLUMN period_start DROP NOT NULL;
		ALTER TABLE finsight.insights ALTER COLUMN period_end DROP NOT NULL;
		UPDATE finsight.insights SET period_start = NULL, period_end = NULL WHERE user_id = `+strconv.Itoa(userID)); err != nil {
		t.Fatalf("simulate legacy row: %v", err)
	}
	for run := 0; run < 2; run++ {
		if _, err := db.DB.ExecContext(ctx, string(migrationSQL)); err != nil {
			t.Fatalf("migration run %d: %v", run, err)
		}
	}
	var periodStart, periodEnd string
	if err := db.DB.QueryRowContext(ctx, `
		SELECT period_start::text, period_end::text FROM finsight.insights WHERE user_id = $1
	`, userID).Scan(&periodStart, &periodEnd); err != nil {
		t.Fatalf("backfilled row: %v", err)
	}
	if periodStart != "2026-03-01" || periodEnd != "2026-03-31" {
		t.Fatalf("period = %s to %s", periodStart, periodEnd)
	}
}
