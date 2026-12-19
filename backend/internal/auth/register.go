package auth

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/phone"
)

// termsVersion labels the terms text the user accepted at signup.
const termsVersion = "v1-sandbox"

var (
	// ErrTermsNotAccepted means the terms checkbox was not ticked.
	ErrTermsNotAccepted = errors.New("terms must be accepted")
	// ErrNameRequired means first or last name is blank.
	ErrNameRequired = errors.New("first and last name are required")
	// ErrInvalidEmail means the email has no usable shape.
	ErrInvalidEmail = errors.New("invalid email address")
	// ErrInvalidPhone means the optional phone is not a US or Canadian number.
	ErrInvalidPhone = errors.New("invalid phone number")
)

// RegisterInput carries the signup fields. DateOfBirth is YYYY-MM-DD and Phone is optional.
type RegisterInput struct {
	Email                     string
	Password                  string
	FirstName                 string
	LastName                  string
	Phone                     string
	DateOfBirth               string
	TermsAccepted             bool
	AgeConsentPersonalization bool
	MarketingConsent          bool
}

// TokenResult is an issued bearer plus refresh pair.
type TokenResult struct {
	AccessToken  string
	RefreshToken string
	ExpiresIn    int64
	UserID       int
}

func (service *Service) currentTime() time.Time {
	if service.clock != nil {
		return service.clock()
	}
	return time.Now()
}

// RegisterAccount validates the signup, creates the user and issues tokens in one step.
// Nothing is stored when validation fails. The phone is stored unverified and never texted.
func (service *Service) RegisterAccount(ctx context.Context, input RegisterInput) (*TokenResult, error) {
	now := service.currentTime()
	if !input.TermsAccepted {
		return nil, ErrTermsNotAccepted
	}
	firstName := strings.TrimSpace(input.FirstName)
	lastName := strings.TrimSpace(input.LastName)
	if firstName == "" || lastName == "" {
		return nil, ErrNameRequired
	}
	if !strings.Contains(strings.TrimSpace(input.Email), "@") {
		return nil, ErrInvalidEmail
	}
	if err := validateNewPassword(input.Password); err != nil {
		return nil, err
	}
	dateOfBirth, err := ParseDateOfBirth(strings.TrimSpace(input.DateOfBirth), now)
	if err != nil {
		return nil, err
	}
	if DeriveAge(dateOfBirth, now) < MinimumSignupAge {
		return nil, ErrUnderage
	}
	var phoneE164 string
	if strings.TrimSpace(input.Phone) != "" {
		phoneE164, err = phone.Normalize(input.Phone)
		if err != nil {
			return nil, fmt.Errorf("auth: phone: %w", ErrInvalidPhone)
		}
	}

	passwordHash, err := hashPassword(input.Password, service.bcryptCost)
	if err != nil {
		return nil, err
	}
	userID, err := repository.CreateUserWithProfile(ctx, repository.NewUser{
		Email:                     input.Email,
		PasswordHash:              string(passwordHash),
		FirstName:                 firstName,
		LastName:                  lastName,
		PhoneE164:                 phoneE164,
		DateOfBirth:               dateOfBirth,
		AgeConsentPersonalization: input.AgeConsentPersonalization,
		MarketingConsent:          input.MarketingConsent,
		TermsAcceptedVersion:      termsVersion,
		TermsAcceptedAt:           now,
	})
	if err != nil {
		return nil, err
	}
	accessToken, refreshToken, expiresIn, err := service.issueStoredRefreshPair(ctx, userID)
	if err != nil {
		return nil, err
	}
	return &TokenResult{AccessToken: accessToken, RefreshToken: refreshToken, ExpiresIn: expiresIn, UserID: userID}, nil
}
