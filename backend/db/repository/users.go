package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/lib/pq"

	"github.com/AntVith/FinSight/backend/db"
)

var ErrEmailTaken = errors.New("email already registered")

type User struct {
	ID            int
	Email         string
	PasswordHash  string
	FirstName     string
	LastName      string
	EmailVerified bool
	CreatedAt     time.Time
	UpdatedAt     time.Time

	PhoneE164                 string
	PhoneVerifiedAt           *time.Time
	DateOfBirth               *time.Time
	AgeConsentPersonalization bool
	MarketingConsent          bool
	TermsAcceptedVersion      string
	TermsAcceptedAt           *time.Time
	EmploymentStatus          string
	IncomeRange               string
	ReferralSource            string
	FinancialGoals            []string
	ProfilePromptSkipCount    int
}

// userSelectColumns lists the columns scanUser expects, in order.
const userSelectColumns = `id, email, COALESCE(password_hash, ''), COALESCE(first_name, ''), COALESCE(last_name, ''),
		       email_verified, created_at, updated_at,
		       COALESCE(phone_e164, ''), phone_verified_at, date_of_birth,
		       age_consent_personalization, marketing_consent,
		       COALESCE(terms_accepted_version, ''), terms_accepted_at,
		       COALESCE(employment_status, ''), COALESCE(income_range, ''), COALESCE(referral_source, ''),
		       financial_goals, profile_prompt_skip_count`

type rowScanner interface {
	Scan(dest ...any) error
}

func scanUser(row rowScanner) (*User, error) {
	var user User
	var phoneVerifiedAt, dateOfBirth, termsAcceptedAt sql.NullTime
	var goals pq.StringArray
	err := row.Scan(
		&user.ID, &user.Email, &user.PasswordHash, &user.FirstName, &user.LastName,
		&user.EmailVerified, &user.CreatedAt, &user.UpdatedAt,
		&user.PhoneE164, &phoneVerifiedAt, &dateOfBirth,
		&user.AgeConsentPersonalization, &user.MarketingConsent,
		&user.TermsAcceptedVersion, &termsAcceptedAt,
		&user.EmploymentStatus, &user.IncomeRange, &user.ReferralSource,
		&goals, &user.ProfilePromptSkipCount,
	)
	if err != nil {
		return nil, err
	}
	if phoneVerifiedAt.Valid {
		user.PhoneVerifiedAt = &phoneVerifiedAt.Time
	}
	if dateOfBirth.Valid {
		user.DateOfBirth = &dateOfBirth.Time
	}
	if termsAcceptedAt.Valid {
		user.TermsAcceptedAt = &termsAcceptedAt.Time
	}
	user.FinancialGoals = []string(goals)
	return &user, nil
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

func CreateUser(ctx context.Context, email, passwordHash, firstName, lastName string) (int, error) {
	normalized := normalizeEmail(email)

	var identifier int
	err := db.DB.QueryRowContext(ctx, `
		INSERT INTO finsight.users (email, password_hash, first_name, last_name, email_verified)
		VALUES ($1, $2, NULLIF(trim($3), ''), NULLIF(trim($4), ''), FALSE)
		RETURNING id
	`, normalized, passwordHash, firstName, lastName).Scan(&identifier)

	if err != nil {
		var pqErr *pq.Error
		if errors.As(err, &pqErr) && pqErr.Code == "23505" {
			return 0, ErrEmailTaken
		}
		return 0, fmt.Errorf("error creating user: %w", err)
	}

	return identifier, nil
}

func GetUserByEmail(ctx context.Context, email string) (*User, error) {
	normalized := normalizeEmail(email)

	var user User
	err := db.DB.QueryRowContext(ctx, `
		SELECT id, email, COALESCE(password_hash, ''), COALESCE(first_name, ''), COALESCE(last_name, ''),
		       email_verified, created_at, updated_at
		FROM finsight.users
		WHERE email = $1
	`, normalized).Scan(
		&user.ID,
		&user.Email,
		&user.PasswordHash,
		&user.FirstName,
		&user.LastName,
		&user.EmailVerified,
		&user.CreatedAt,
		&user.UpdatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("error querying user: %w", err)
	}

	return &user, nil
}

// GetUserDetailsByEmail loads a user with phone, consent and profile fields. Returns nil when missing.
func GetUserDetailsByEmail(ctx context.Context, email string) (*User, error) {
	normalized := normalizeEmail(email)

	user, err := scanUser(db.DB.QueryRowContext(ctx, `
		SELECT `+userSelectColumns+`
		FROM finsight.users
		WHERE email = $1
	`, normalized))

	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("error querying user details: %w", err)
	}

	return user, nil
}

// GetUserByID loads a user row by primary key. Returns nil when missing.
func GetUserByID(ctx context.Context, userID int) (*User, error) {
	var user User
	err := db.DB.QueryRowContext(ctx, `
		SELECT id, email, COALESCE(password_hash, ''), COALESCE(first_name, ''), COALESCE(last_name, ''),
		       email_verified, created_at, updated_at
		FROM finsight.users
		WHERE id = $1
	`, userID).Scan(
		&user.ID,
		&user.Email,
		&user.PasswordHash,
		&user.FirstName,
		&user.LastName,
		&user.EmailVerified,
		&user.CreatedAt,
		&user.UpdatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("error querying user by id: %w", err)
	}

	return &user, nil
}

// GetUserDetailsByID loads a user with phone, consent and profile fields. Returns nil when missing.
func GetUserDetailsByID(ctx context.Context, userID int) (*User, error) {
	user, err := scanUser(db.DB.QueryRowContext(ctx, `
		SELECT `+userSelectColumns+`
		FROM finsight.users
		WHERE id = $1
	`, userID))

	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("error querying user details by id: %w", err)
	}

	return user, nil
}

// PendingUser carries the signup fields for an account awaiting phone verification.
type PendingUser struct {
	Email                     string
	PasswordHash              string
	FirstName                 string
	LastName                  string
	PhoneE164                 string
	DateOfBirth               time.Time
	AgeConsentPersonalization bool
	MarketingConsent          bool
	TermsAcceptedVersion      string
	TermsAcceptedAt           time.Time
}

// CreateUserPending inserts a user whose phone is not yet verified. Names are trimmed
// like CreateUser; a duplicate email maps to ErrEmailTaken.
func CreateUserPending(ctx context.Context, pending PendingUser) (int, error) {
	var identifier int
	err := db.DB.QueryRowContext(ctx, `
		INSERT INTO finsight.users (
			email, password_hash, first_name, last_name, email_verified,
			phone_e164, date_of_birth, age_consent_personalization, marketing_consent,
			terms_accepted_version, terms_accepted_at
		)
		VALUES ($1, $2, NULLIF(trim($3), ''), NULLIF(trim($4), ''), FALSE, $5, $6, $7, $8, $9, $10)
		RETURNING id
	`, normalizeEmail(pending.Email), pending.PasswordHash, pending.FirstName, pending.LastName,
		pending.PhoneE164, pending.DateOfBirth, pending.AgeConsentPersonalization, pending.MarketingConsent,
		pending.TermsAcceptedVersion, pending.TermsAcceptedAt).Scan(&identifier)
	if err != nil {
		var pqErr *pq.Error
		if errors.As(err, &pqErr) && pqErr.Code == "23505" {
			return 0, ErrEmailTaken
		}
		return 0, fmt.Errorf("repository: create pending user: %w", err)
	}
	return identifier, nil
}

// MarkPhoneVerified stamps phone_verified_at for the user.
func MarkPhoneVerified(ctx context.Context, userID int, verifiedAt time.Time) error {
	if _, err := db.DB.ExecContext(ctx, `
		UPDATE finsight.users
		SET phone_verified_at = $2, updated_at = NOW()
		WHERE id = $1
	`, userID, verifiedAt); err != nil {
		return fmt.Errorf("repository: mark phone verified: %w", err)
	}
	return nil
}

// SetUserPhone stores a new unverified phone for an existing user and clears any prior verification.
func SetUserPhone(ctx context.Context, userID int, phoneE164 string) error {
	if _, err := db.DB.ExecContext(ctx, `
		UPDATE finsight.users
		SET phone_e164 = $2, phone_verified_at = NULL, updated_at = NOW()
		WHERE id = $1
	`, userID, phoneE164); err != nil {
		return fmt.Errorf("repository: set user phone: %w", err)
	}
	return nil
}

// ProfileUpdate holds the optional post-signup profile answers. Empty strings clear a field.
type ProfileUpdate struct {
	EmploymentStatus string
	IncomeRange      string
	ReferralSource   string
	FinancialGoals   []string
	MarketingConsent bool
}

// UpdateProfile saves the finish-your-profile answers in one statement.
func UpdateProfile(ctx context.Context, userID int, update ProfileUpdate) error {
	if _, err := db.DB.ExecContext(ctx, `
		UPDATE finsight.users
		SET employment_status = NULLIF($2, ''),
		    income_range = NULLIF($3, ''),
		    referral_source = NULLIF($4, ''),
		    financial_goals = $5,
		    marketing_consent = $6,
		    updated_at = NOW()
		WHERE id = $1
	`, userID, update.EmploymentStatus, update.IncomeRange, update.ReferralSource,
		pq.Array(update.FinancialGoals), update.MarketingConsent); err != nil {
		return fmt.Errorf("repository: update profile: %w", err)
	}
	return nil
}

// IncrementProfilePromptSkip counts one dismissal of the profile modal and returns the total.
func IncrementProfilePromptSkip(ctx context.Context, userID int) (int, error) {
	var skips int
	err := db.DB.QueryRowContext(ctx, `
		UPDATE finsight.users
		SET profile_prompt_skip_count = LEAST(profile_prompt_skip_count + 1, 32767), updated_at = NOW()
		WHERE id = $1
		RETURNING profile_prompt_skip_count
	`, userID).Scan(&skips)
	if err != nil {
		return 0, fmt.Errorf("repository: increment profile prompt skip: %w", err)
	}
	return skips, nil
}

// SetVerifiedUserPhone stores a phone and marks it verified in one statement, so an
// abandoned add-phone flow never leaves an unverified number on the account.
func SetVerifiedUserPhone(ctx context.Context, userID int, phoneE164 string, verifiedAt time.Time) error {
	if _, err := db.DB.ExecContext(ctx, `
		UPDATE finsight.users
		SET phone_e164 = $2, phone_verified_at = $3, updated_at = NOW()
		WHERE id = $1
	`, userID, phoneE164, verifiedAt); err != nil {
		return fmt.Errorf("repository: set verified user phone: %w", err)
	}
	return nil
}

// ProfileState is the full consent and answers state written by SaveProfileState.
type ProfileState struct {
	AgeConsentPersonalization bool
	EmploymentStatus          string
	IncomeRange               string
	ReferralSource            string
	FinancialGoals            []string
}

// SaveProfileState writes consent and all profile answers in one statement. Empty values
// are stored as NULL, so callers pass the merged final state.
func SaveProfileState(ctx context.Context, userID int, state ProfileState) error {
	if _, err := db.DB.ExecContext(ctx, `
		UPDATE finsight.users
		SET age_consent_personalization = $2,
		    employment_status = NULLIF($3, ''),
		    income_range = NULLIF($4, ''),
		    referral_source = NULLIF($5, ''),
		    financial_goals = $6,
		    updated_at = NOW()
		WHERE id = $1
	`, userID, state.AgeConsentPersonalization, state.EmploymentStatus, state.IncomeRange,
		state.ReferralSource, pq.Array(state.FinancialGoals)); err != nil {
		return fmt.Errorf("repository: save profile state: %w", err)
	}
	return nil
}

// IncrementProfilePromptSkipCapped counts one dismissal of the profile modal, never
// exceeding maxSkips, and returns the stored total.
func IncrementProfilePromptSkipCapped(ctx context.Context, userID, maxSkips int) (int, error) {
	var skips int
	err := db.DB.QueryRowContext(ctx, `
		UPDATE finsight.users
		SET profile_prompt_skip_count = LEAST(profile_prompt_skip_count + 1, $2), updated_at = NOW()
		WHERE id = $1
		RETURNING profile_prompt_skip_count
	`, userID, maxSkips).Scan(&skips)
	if err != nil {
		return 0, fmt.Errorf("repository: increment capped profile prompt skip: %w", err)
	}
	return skips, nil
}

// DeleteStaleUnverifiedSignups removes pending signups older than maxAge whose phone was
// never verified. Age is measured by the database clock because users.created_at is stored
// without a time zone, so comparing it with a Go time would depend on the session zone. Only
// rows created through signup (terms accepted) with no issued session are touched, so legacy
// users who later add an unverified phone are never deleted.
func DeleteStaleUnverifiedSignups(ctx context.Context, maxAge time.Duration) (int64, error) {
	result, err := db.DB.ExecContext(ctx, `
		DELETE FROM finsight.users u
		WHERE u.phone_e164 IS NOT NULL
		  AND u.phone_verified_at IS NULL
		  AND u.terms_accepted_at IS NOT NULL
		  AND u.created_at < NOW() - make_interval(secs => $1)
		  AND NOT EXISTS (SELECT 1 FROM finsight.refresh_tokens r WHERE r.user_id = u.id)
	`, maxAge.Seconds())
	if err != nil {
		return 0, fmt.Errorf("repository: delete stale unverified signups: %w", err)
	}
	removed, err := result.RowsAffected()
	if err != nil {
		return 0, fmt.Errorf("repository: delete stale unverified signups: rows affected: %w", err)
	}
	return removed, nil
}
