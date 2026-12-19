package repository

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

func stringPointer(value string) *string { return &value }
func boolPointer(value bool) *bool       { return &value }

func TestListLearnCompletionsScopesToUser(t *testing.T) {
	mock := useMockDB(t)
	completedAt := time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)
	mock.ExpectQuery(`FROM finsight\.learn_progress\s+WHERE user_id = \$1`).
		WithArgs(3).
		WillReturnRows(sqlmock.NewRows([]string{"lesson_id", "completed_at"}).AddRow("fake-lesson", completedAt))

	completions, err := ListLearnCompletions(context.Background(), 3)
	if err != nil || len(completions) != 1 || completions[0].LessonID != "fake-lesson" || !completions[0].CompletedAt.Equal(completedAt) {
		t.Fatalf("unexpected result %+v, %v", completions, err)
	}
}

func TestListLearnCompletionsError(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.learn_progress`).WillReturnError(errors.New("boom"))
	if _, err := ListLearnCompletions(context.Background(), 3); err == nil || !strings.Contains(err.Error(), "repository: list learn completions") {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestCompleteLessonIsIdempotentInsertThenRead(t *testing.T) {
	mock := useMockDB(t)
	completedAt := time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)
	mock.ExpectExec(`INSERT INTO finsight\.learn_progress .* ON CONFLICT \(user_id, lesson_id\) DO NOTHING`).
		WithArgs(3, "fake-lesson", 100).
		WillReturnResult(sqlmock.NewResult(0, 0))
	mock.ExpectQuery(`FROM finsight\.learn_progress\s+WHERE user_id = \$1 AND lesson_id = \$2`).
		WithArgs(3, "fake-lesson").
		WillReturnRows(sqlmock.NewRows([]string{"lesson_id", "completed_at"}).AddRow("fake-lesson", completedAt))

	completion, err := CompleteLesson(context.Background(), 3, "fake-lesson", 100)
	if err != nil || completion.LessonID != "fake-lesson" || !completion.CompletedAt.Equal(completedAt) {
		t.Fatalf("unexpected result %+v, %v", completion, err)
	}
}

func TestCompleteLessonReportsLimitWhenNothingStored(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectExec(`INSERT INTO finsight\.learn_progress`).WillReturnResult(sqlmock.NewResult(0, 0))
	mock.ExpectQuery(`FROM finsight\.learn_progress`).WillReturnRows(sqlmock.NewRows([]string{"lesson_id", "completed_at"}))

	if _, err := CompleteLesson(context.Background(), 3, "fake-lesson", 1); !errors.Is(err, ErrLearnProgressLimit) {
		t.Fatalf("expected ErrLearnProgressLimit, got %v", err)
	}
}

func TestCompleteLessonWrapsErrors(t *testing.T) {
	boom := errors.New("boom")
	mock := useMockDB(t)
	mock.ExpectExec(`INSERT INTO finsight\.learn_progress`).WillReturnError(boom)
	if _, err := CompleteLesson(context.Background(), 3, "fake-lesson", 100); !errors.Is(err, boom) || !strings.Contains(err.Error(), "repository: complete lesson") {
		t.Fatalf("expected wrapped insert error, got %v", err)
	}

	mock.ExpectExec(`INSERT INTO finsight\.learn_progress`).WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectQuery(`FROM finsight\.learn_progress`).WillReturnError(boom)
	if _, err := CompleteLesson(context.Background(), 3, "fake-lesson", 100); !errors.Is(err, boom) {
		t.Fatalf("expected wrapped read error, got %v", err)
	}
}

func TestResetLearnProgressDeletesOnlyThatUser(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectExec(`DELETE FROM finsight\.learn_progress WHERE user_id = \$1`).
		WithArgs(3).WillReturnResult(sqlmock.NewResult(0, 2))
	if err := ResetLearnProgress(context.Background(), 3); err != nil {
		t.Fatalf("ResetLearnProgress: %v", err)
	}

	mock.ExpectExec(`DELETE FROM finsight\.learn_progress`).WillReturnError(errors.New("boom"))
	if err := ResetLearnProgress(context.Background(), 3); err == nil {
		t.Fatal("expected error")
	}
}

func TestGetLearnProfileReturnsEmptyWhenMissing(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.learn_profile\s+WHERE user_id = \$1`).
		WithArgs(3).
		WillReturnRows(sqlmock.NewRows([]string{"monthly_income_band", "has_children", "has_student_loans"}))

	profile, err := GetLearnProfile(context.Background(), 3)
	if err != nil || profile.MonthlyIncomeBand != nil || profile.HasChildren != nil || profile.HasStudentLoans != nil {
		t.Fatalf("expected empty profile, got %+v, %v", profile, err)
	}
}

func TestGetLearnProfileReadsNullableColumns(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectQuery(`FROM finsight\.learn_profile`).
		WillReturnRows(sqlmock.NewRows([]string{"monthly_income_band", "has_children", "has_student_loans"}).AddRow("2k_4k", true, nil))

	profile, err := GetLearnProfile(context.Background(), 3)
	if err != nil || profile.MonthlyIncomeBand == nil || *profile.MonthlyIncomeBand != "2k_4k" ||
		profile.HasChildren == nil || !*profile.HasChildren || profile.HasStudentLoans != nil {
		t.Fatalf("unexpected profile %+v, %v", profile, err)
	}

	mock.ExpectQuery(`FROM finsight\.learn_profile`).WillReturnError(errors.New("boom"))
	if _, err := GetLearnProfile(context.Background(), 3); err == nil || !strings.Contains(err.Error(), "repository: get learn profile") {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestUpdateLearnProfilePassesSetFlagsForPartialAndNullClear(t *testing.T) {
	mock := useMockDB(t)
	columns := []string{"monthly_income_band", "has_children", "has_student_loans"}
	// Partial: only has_children is touched.
	mock.ExpectQuery(`INSERT INTO finsight\.learn_profile .* ON CONFLICT \(user_id\) DO UPDATE`).
		WithArgs(3, nil, boolPointer(true), nil, false, true, false).
		WillReturnRows(sqlmock.NewRows(columns).AddRow("4k_6k", true, nil))
	profile, err := UpdateLearnProfile(context.Background(), 3, LearnProfilePatch{SetHasChildren: true, HasChildren: boolPointer(true)})
	if err != nil || profile.MonthlyIncomeBand == nil || *profile.MonthlyIncomeBand != "4k_6k" {
		t.Fatalf("partial update: %+v, %v", profile, err)
	}

	// Null clear: income band flagged as set with a nil value.
	mock.ExpectQuery(`INSERT INTO finsight\.learn_profile`).
		WithArgs(3, nil, nil, nil, true, false, false).
		WillReturnRows(sqlmock.NewRows(columns).AddRow(nil, true, nil))
	profile, err = UpdateLearnProfile(context.Background(), 3, LearnProfilePatch{SetMonthlyIncomeBand: true})
	if err != nil || profile.MonthlyIncomeBand != nil {
		t.Fatalf("null clear: %+v, %v", profile, err)
	}

	mock.ExpectQuery(`INSERT INTO finsight\.learn_profile`).
		WithArgs(3, stringPointer("9k_plus"), nil, boolPointer(false), true, false, true).
		WillReturnError(errors.New("boom"))
	_, err = UpdateLearnProfile(context.Background(), 3, LearnProfilePatch{
		SetMonthlyIncomeBand: true, MonthlyIncomeBand: stringPointer("9k_plus"),
		SetHasStudentLoans: true, HasStudentLoans: boolPointer(false),
	})
	if err == nil || !strings.Contains(err.Error(), "repository: update learn profile") {
		t.Fatalf("expected wrapped error, got %v", err)
	}
}

func TestDeleteLearnProfile(t *testing.T) {
	mock := useMockDB(t)
	mock.ExpectExec(`DELETE FROM finsight\.learn_profile WHERE user_id = \$1`).
		WithArgs(3).WillReturnResult(sqlmock.NewResult(0, 1))
	if err := DeleteLearnProfile(context.Background(), 3); err != nil {
		t.Fatalf("DeleteLearnProfile: %v", err)
	}

	mock.ExpectExec(`DELETE FROM finsight\.learn_profile`).WillReturnError(errors.New("boom"))
	if err := DeleteLearnProfile(context.Background(), 3); err == nil {
		t.Fatal("expected error")
	}
}
