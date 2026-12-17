// Package testdb connects integration tests to a dedicated Postgres database.
package testdb

import (
	"context"
	"database/sql"
	"os"
	"testing"

	_ "github.com/lib/pq"

	"github.com/AntVith/FinSight/backend/db"
)

// Open points db.DB at TEST_DATABASE_URL and applies migrations. The test is
// skipped when the variable is unset, so plain `go test` needs no database.
// Use a throwaway database: the tests insert and delete their own fake rows.
func Open(t *testing.T) {
	t.Helper()
	connectionString := os.Getenv("TEST_DATABASE_URL")
	if connectionString == "" {
		t.Skip("TEST_DATABASE_URL not set; skipping database test")
	}
	handle, err := sql.Open("postgres", connectionString)
	if err != nil {
		t.Fatalf("open test database: %v", err)
	}
	t.Cleanup(func() { _ = handle.Close() })
	db.DB = handle
	if err := db.RunMigrations(context.Background()); err != nil {
		t.Fatalf("run migrations: %v", err)
	}
}
