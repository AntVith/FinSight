package repository

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	"github.com/AntVith/FinSight/backend/db"
)

// PhoneVerification is one issued SMS code. Only a salted hash of the code is stored.
type PhoneVerification struct {
	ID         int
	UserID     int
	Purpose    string
	PhoneE164  string
	CodeHash   string
	Salt       string
	ExpiresAt  time.Time
	Attempts   int
	CreatedAt  time.Time
	ConsumedAt *time.Time
}

// InsertPhoneVerification stores a new code row and returns its id.
func InsertPhoneVerification(ctx context.Context, verification PhoneVerification) (int, error) {
	var identifier int
	err := db.DB.QueryRowContext(ctx, `
		INSERT INTO finsight.phone_verifications (user_id, purpose, phone_e164, code_hash, salt, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id
	`, verification.UserID, verification.Purpose, verification.PhoneE164, verification.CodeHash,
		verification.Salt, verification.ExpiresAt).Scan(&identifier)
	if err != nil {
		return 0, fmt.Errorf("repository: insert phone verification: %w", err)
	}
	return identifier, nil
}

// GetLatestActivePhoneVerification returns the newest unconsumed, unexpired code for the
// user, phone and purpose, or nil when none exists.
func GetLatestActivePhoneVerification(ctx context.Context, userID int, phoneE164, purpose string, now time.Time) (*PhoneVerification, error) {
	var verification PhoneVerification
	var consumedAt sql.NullTime
	err := db.DB.QueryRowContext(ctx, `
		SELECT id, user_id, purpose, phone_e164, code_hash, salt, expires_at, attempts, created_at, consumed_at
		FROM finsight.phone_verifications
		WHERE user_id = $1 AND phone_e164 = $2 AND purpose = $3
		  AND consumed_at IS NULL AND expires_at > $4
		ORDER BY created_at DESC, id DESC
		LIMIT 1
	`, userID, phoneE164, purpose, now).Scan(
		&verification.ID, &verification.UserID, &verification.Purpose, &verification.PhoneE164,
		&verification.CodeHash, &verification.Salt, &verification.ExpiresAt, &verification.Attempts,
		&verification.CreatedAt, &consumedAt,
	)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("repository: query active phone verification: %w", err)
	}
	if consumedAt.Valid {
		verification.ConsumedAt = &consumedAt.Time
	}
	return &verification, nil
}

// ClaimPhoneVerificationAttempt atomically spends one guess on a code and returns the new
// count. The cap is enforced in the UPDATE, so concurrent guesses cannot exceed maxAttempts;
// claimed is false when the cap is already reached or the row is gone.
func ClaimPhoneVerificationAttempt(ctx context.Context, verificationID, maxAttempts int) (attempts int, claimed bool, err error) {
	err = db.DB.QueryRowContext(ctx, `
		UPDATE finsight.phone_verifications
		SET attempts = attempts + 1
		WHERE id = $1 AND attempts < $2 AND consumed_at IS NULL
		RETURNING attempts
	`, verificationID, maxAttempts).Scan(&attempts)
	if err == sql.ErrNoRows {
		return 0, false, nil
	}
	if err != nil {
		return 0, false, fmt.Errorf("repository: claim phone verification attempt: %w", err)
	}
	return attempts, true, nil
}

// ConsumePhoneVerification marks a code used. It reports false when the row was already
// consumed, so a code cannot be redeemed twice.
func ConsumePhoneVerification(ctx context.Context, verificationID int, now time.Time) (bool, error) {
	result, err := db.DB.ExecContext(ctx, `
		UPDATE finsight.phone_verifications
		SET consumed_at = $2
		WHERE id = $1 AND consumed_at IS NULL
	`, verificationID, now)
	if err != nil {
		return false, fmt.Errorf("repository: consume phone verification: %w", err)
	}
	affected, err := result.RowsAffected()
	if err != nil {
		return false, fmt.Errorf("repository: consume phone verification rows: %w", err)
	}
	return affected > 0, nil
}

// InvalidatePhoneVerifications retires every open code for the user and purpose, called
// before issuing a replacement.
func InvalidatePhoneVerifications(ctx context.Context, userID int, purpose string, now time.Time) error {
	if _, err := db.DB.ExecContext(ctx, `
		UPDATE finsight.phone_verifications
		SET consumed_at = $3
		WHERE user_id = $1 AND purpose = $2 AND consumed_at IS NULL
	`, userID, purpose, now); err != nil {
		return fmt.Errorf("repository: invalidate phone verifications: %w", err)
	}
	return nil
}

// CountPhoneVerificationSendsSince counts codes sent to a phone at or after since, for
// the per-phone hourly limit.
func CountPhoneVerificationSendsSince(ctx context.Context, phoneE164 string, since time.Time) (int, error) {
	var sends int
	err := db.DB.QueryRowContext(ctx, `
		SELECT COUNT(*)
		FROM finsight.phone_verifications
		WHERE phone_e164 = $1 AND created_at >= $2
	`, phoneE164, since).Scan(&sends)
	if err != nil {
		return 0, fmt.Errorf("repository: count phone verification sends: %w", err)
	}
	return sends, nil
}
