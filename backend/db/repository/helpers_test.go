package repository

import (
	"testing"

	"github.com/DATA-DOG/go-sqlmock"

	"github.com/AntVith/FinSight/backend/db"
)

// useMockDB swaps the package-level db.DB for a sqlmock handle and restores it on cleanup.
// Every expectation must have been consumed by the time the test ends.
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
