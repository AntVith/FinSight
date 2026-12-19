package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	"github.com/AntVith/FinSight/backend/db"
)

// ErrLearnProgressLimit is returned when a user already completed the maximum number of lessons.
var ErrLearnProgressLimit = errors.New("repository: learn progress limit reached")

// LearnCompletion mirrors one row in finsight.learn_progress.
type LearnCompletion struct {
	LessonID    string
	CompletedAt time.Time
}

// LearnProfile mirrors finsight.learn_profile. Nil means the user has not answered.
type LearnProfile struct {
	MonthlyIncomeBand *string
	HasChildren       *bool
	HasStudentLoans   *bool
}

// LearnProfilePatch describes a partial profile update. A field is touched only
// when its Set flag is true; a nil value with Set true clears the column.
type LearnProfilePatch struct {
	SetMonthlyIncomeBand bool
	MonthlyIncomeBand    *string
	SetHasChildren       bool
	HasChildren          *bool
	SetHasStudentLoans   bool
	HasStudentLoans      *bool
}

// ListLearnCompletions returns the user's completed lessons, oldest first.
func ListLearnCompletions(ctx context.Context, userID int) ([]LearnCompletion, error) {
	rows, err := db.DB.QueryContext(ctx, `
		SELECT lesson_id, completed_at
		FROM finsight.learn_progress
		WHERE user_id = $1
		ORDER BY completed_at, lesson_id
	`, userID)
	if err != nil {
		return nil, fmt.Errorf("repository: list learn completions: %w", err)
	}
	defer rows.Close()

	var completions []LearnCompletion
	for rows.Next() {
		var completion LearnCompletion
		if err := rows.Scan(&completion.LessonID, &completion.CompletedAt); err != nil {
			return nil, fmt.Errorf("repository: list learn completions: scan: %w", err)
		}
		completions = append(completions, completion)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("repository: list learn completions: rows: %w", err)
	}
	return completions, nil
}

// CompleteLesson records a completion idempotently and keeps the original
// timestamp on repeats. It returns ErrLearnProgressLimit when a new lesson
// would exceed maxLessons for the user.
func CompleteLesson(ctx context.Context, userID int, lessonID string, maxLessons int) (*LearnCompletion, error) {
	if _, err := db.DB.ExecContext(ctx, `
		INSERT INTO finsight.learn_progress (user_id, lesson_id)
		SELECT $1, $2
		WHERE (SELECT COUNT(*) FROM finsight.learn_progress WHERE user_id = $1) < $3
		ON CONFLICT (user_id, lesson_id) DO NOTHING
	`, userID, lessonID, maxLessons); err != nil {
		return nil, fmt.Errorf("repository: complete lesson: %w", err)
	}

	var completion LearnCompletion
	err := db.DB.QueryRowContext(ctx, `
		SELECT lesson_id, completed_at
		FROM finsight.learn_progress
		WHERE user_id = $1 AND lesson_id = $2
	`, userID, lessonID).Scan(&completion.LessonID, &completion.CompletedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrLearnProgressLimit
	}
	if err != nil {
		return nil, fmt.Errorf("repository: complete lesson: load: %w", err)
	}
	return &completion, nil
}

// ResetLearnProgress deletes all of the user's completed lessons.
func ResetLearnProgress(ctx context.Context, userID int) error {
	if _, err := db.DB.ExecContext(ctx, `
		DELETE FROM finsight.learn_progress WHERE user_id = $1
	`, userID); err != nil {
		return fmt.Errorf("repository: reset learn progress: %w", err)
	}
	return nil
}

// GetLearnProfile returns the user's profile, or an all-nil profile when none is stored.
func GetLearnProfile(ctx context.Context, userID int) (*LearnProfile, error) {
	var profile LearnProfile
	err := db.DB.QueryRowContext(ctx, `
		SELECT monthly_income_band, has_children, has_student_loans
		FROM finsight.learn_profile
		WHERE user_id = $1
	`, userID).Scan(&profile.MonthlyIncomeBand, &profile.HasChildren, &profile.HasStudentLoans)
	if errors.Is(err, sql.ErrNoRows) {
		return &LearnProfile{}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("repository: get learn profile: %w", err)
	}
	return &profile, nil
}

// UpdateLearnProfile applies a partial update, creating the row on first use.
func UpdateLearnProfile(ctx context.Context, userID int, patch LearnProfilePatch) (*LearnProfile, error) {
	var profile LearnProfile
	err := db.DB.QueryRowContext(ctx, `
		INSERT INTO finsight.learn_profile (user_id, monthly_income_band, has_children, has_student_loans)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id) DO UPDATE SET
			monthly_income_band = CASE WHEN $5::boolean THEN EXCLUDED.monthly_income_band ELSE finsight.learn_profile.monthly_income_band END,
			has_children        = CASE WHEN $6::boolean THEN EXCLUDED.has_children ELSE finsight.learn_profile.has_children END,
			has_student_loans   = CASE WHEN $7::boolean THEN EXCLUDED.has_student_loans ELSE finsight.learn_profile.has_student_loans END,
			updated_at          = NOW()
		RETURNING monthly_income_band, has_children, has_student_loans
	`, userID, patch.MonthlyIncomeBand, patch.HasChildren, patch.HasStudentLoans,
		patch.SetMonthlyIncomeBand, patch.SetHasChildren, patch.SetHasStudentLoans,
	).Scan(&profile.MonthlyIncomeBand, &profile.HasChildren, &profile.HasStudentLoans)
	if err != nil {
		return nil, fmt.Errorf("repository: update learn profile: %w", err)
	}
	return &profile, nil
}

// DeleteLearnProfile removes the user's stored profile, if any.
func DeleteLearnProfile(ctx context.Context, userID int) error {
	if _, err := db.DB.ExecContext(ctx, `
		DELETE FROM finsight.learn_profile WHERE user_id = $1
	`, userID); err != nil {
		return fmt.Errorf("repository: delete learn profile: %w", err)
	}
	return nil
}
