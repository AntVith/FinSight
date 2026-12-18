package auth

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestPurgeUnverifiedSignupsUsesTwentyFourHoursAndWrapsErrors(t *testing.T) {
	service, _ := mockedService(t, time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC))
	mock := useMockDB(t)
	mock.ExpectExec(`DELETE FROM finsight\.users`).WithArgs(float64(24 * 3600)).WillReturnResult(sqlmock.NewResult(0, 2))
	removed, err := service.PurgeUnverifiedSignups(context.Background())
	if err != nil || removed != 2 {
		t.Fatalf("expected 2 removed, got %d (%v)", removed, err)
	}

	boom := errors.New("db down")
	mock.ExpectExec(`DELETE FROM finsight\.users`).WillReturnError(boom)
	if _, err := service.PurgeUnverifiedSignups(context.Background()); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}
