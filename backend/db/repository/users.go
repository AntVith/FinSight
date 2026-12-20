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
		       COALESCE(phone_e164, ''), date_of_birth,
		       age_consent_personalization, marketing_consent,
		       COALESCE(terms_accepted_version, ''), terms_accepted_at,
		       COALESCE(employment_status, ''), COALESCE(income_range, ''), COALESCE(referral_source, ''),
		       financial_goals, profile_prompt_skip_count`

type rowScanner interface {
	Scan(dest ...any) error
}

func scanUser(row rowScanner) (*User, error) {
	var user User
	var dateOfBirth, termsAcceptedAt sql.NullTime
	var goals pq.StringArray
	err := row.Scan(
		&user.ID, &user.Email, &user.PasswordHash, &user.FirstName, &user.LastName,
		&user.EmailVerified, &user.CreatedAt, &user.UpdatedAt,
		&user.PhoneE164, &dateOfBirth,
		&user.AgeConsentPersonalization, &user.MarketingConsent,
		&user.TermsAcceptedVersion, &termsAcceptedAt,
		&user.EmploymentStatus, &user.IncomeRange, &user.ReferralSource,
		&goals, &user.ProfilePromptSkipCount,
	)
	if err != nil {
		return nil, err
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

// NewUser carries the signup fields. PhoneE164 may be empty and is stored as NULL.
type NewUser struct {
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

// CreateUserWithProfile inserts a user with the signup profile fields. Names are trimmed
// like CreateUser; a duplicate email maps to ErrEmailTaken. The phone is not unique.
func CreateUserWithProfile(ctx context.Context, newUser NewUser) (int, error) {
	var identifier int
	err := db.DB.QueryRowContext(ctx, `
		INSERT INTO finsight.users (
			email, password_hash, first_name, last_name, email_verified,
			phone_e164, date_of_birth, age_consent_personalization, marketing_consent,
			terms_accepted_version, terms_accepted_at
		)
		VALUES ($1, $2, NULLIF(trim($3), ''), NULLIF(trim($4), ''), FALSE, NULLIF($5, ''), $6, $7, $8, $9, $10)
		RETURNING id
	`, normalizeEmail(newUser.Email), newUser.PasswordHash, newUser.FirstName, newUser.LastName,
		newUser.PhoneE164, newUser.DateOfBirth, newUser.AgeConsentPersonalization, newUser.MarketingConsent,
		newUser.TermsAcceptedVersion, newUser.TermsAcceptedAt).Scan(&identifier)
	if err != nil {
		var pqErr *pq.Error
		if errors.As(err, &pqErr) && pqErr.Code == "23505" {
			return 0, ErrEmailTaken
		}
		return 0, fmt.Errorf("repository: create user with profile: %w", err)
	}
	return identifier, nil
}

// ProfileState is the full consent and answers state written by SaveProfileState.
type ProfileState struct {
	AgeConsentPersonalization bool
	EmploymentStatus          string
	IncomeRange               string
	ReferralSource            string
	FinancialGoals            []string
	FirstName                 string
	LastName                  string
	PhoneE164                 string
	MarketingConsent          bool
}

// SaveProfileState writes consent, account details and all profile answers in one
// statement. Empty values are stored as NULL, so callers pass the merged final state.
func SaveProfileState(ctx context.Context, userID int, state ProfileState) error {
	if _, err := db.DB.ExecContext(ctx, `
		UPDATE finsight.users
		SET age_consent_personalization = $2,
		    employment_status = NULLIF($3, ''),
		    income_range = NULLIF($4, ''),
		    referral_source = NULLIF($5, ''),
		    financial_goals = $6,
		    first_name = NULLIF(trim($7), ''),
		    last_name = NULLIF(trim($8), ''),
		    phone_e164 = NULLIF($9, ''),
		    marketing_consent = $10,
		    updated_at = NOW()
		WHERE id = $1
	`, userID, state.AgeConsentPersonalization, state.EmploymentStatus, state.IncomeRange,
		state.ReferralSource, pq.Array(state.FinancialGoals),
		state.FirstName, state.LastName, state.PhoneE164, state.MarketingConsent); err != nil {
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
