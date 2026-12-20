package profile

import (
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/AntVith/FinSight/backend/internal/phone"
)

// MaxNameLength is the longest first or last name, counted in characters.
const MaxNameLength = 100

// ErrInvalidName means a first or last name is blank or too long.
var ErrInvalidName = errors.New("profile: invalid name")

// ErrInvalidPhone means the phone is not a US or Canadian number.
var ErrInvalidPhone = errors.New("profile: invalid phone number")

// ErrConsentRequired means profile answers were sent without personalization consent.
var ErrConsentRequired = errors.New("profile: personalization consent is required to save profile answers")

// ErrInvalidValue means a field holds a value outside its allowed list.
var ErrInvalidValue = errors.New("profile: invalid value")

// Update is a partial profile change. A nil field is left unchanged.
type Update struct {
	EmploymentStatus          *string
	IncomeRange               *string
	ReferralSource            *string
	FinancialGoals            *[]string
	AgeConsentPersonalization *bool
}

// Answers are the stored optional profile answers.
type Answers struct {
	EmploymentStatus string
	IncomeRange      string
	ReferralSource   string
	FinancialGoals   []string
}

// HasAny reports whether at least one answer is stored.
func (answers Answers) HasAny() bool {
	return answers.EmploymentStatus != "" || answers.IncomeRange != "" ||
		answers.ReferralSource != "" || len(answers.FinancialGoals) > 0
}

// Result is the full state to persist after a valid update.
type Result struct {
	Consent bool
	Answers Answers
}

func (update Update) hasAnswers() bool {
	return update.EmploymentStatus != nil || update.IncomeRange != nil ||
		update.ReferralSource != nil || update.FinancialGoals != nil
}

// Validate merges update onto the stored state and checks every value. It returns an
// error without a partial result, so callers store nothing on failure. Answers need
// consent (sent in the same update or already stored); withdrawing consent clears them.
func Validate(update Update, storedConsent bool, stored Answers) (Result, error) {
	consent := storedConsent
	if update.AgeConsentPersonalization != nil {
		consent = *update.AgeConsentPersonalization
	}

	merged := stored
	if update.EmploymentStatus != nil {
		if !contains(EmploymentStatuses, *update.EmploymentStatus) {
			return Result{}, fmt.Errorf("%w: employment_status", ErrInvalidValue)
		}
		merged.EmploymentStatus = *update.EmploymentStatus
	}
	if update.IncomeRange != nil {
		if !contains(IncomeRanges, *update.IncomeRange) {
			return Result{}, fmt.Errorf("%w: income_range", ErrInvalidValue)
		}
		merged.IncomeRange = *update.IncomeRange
	}
	if update.ReferralSource != nil {
		if !contains(ReferralSources, *update.ReferralSource) {
			return Result{}, fmt.Errorf("%w: referral_source", ErrInvalidValue)
		}
		merged.ReferralSource = *update.ReferralSource
	}
	if update.FinancialGoals != nil {
		goals := *update.FinancialGoals
		if len(goals) > MaxFinancialGoals {
			return Result{}, fmt.Errorf("%w: financial_goals allows at most %d", ErrInvalidValue, MaxFinancialGoals)
		}
		seen := make(map[string]bool, len(goals))
		for _, goal := range goals {
			if !contains(FinancialGoals, goal) || seen[goal] {
				return Result{}, fmt.Errorf("%w: financial_goals", ErrInvalidValue)
			}
			seen[goal] = true
		}
		merged.FinancialGoals = append([]string(nil), goals...)
	}

	if update.hasAnswers() && !consent {
		return Result{}, ErrConsentRequired
	}
	if !consent {
		merged = Answers{}
	}
	return Result{Consent: consent, Answers: merged}, nil
}

// Identity is the account detail state edited from the account page.
type Identity struct {
	FirstName        string
	LastName         string
	PhoneE164        string
	MarketingConsent bool
}

// IdentityUpdate is a partial change to Identity. A nil field is left unchanged. An
// empty Phone clears the stored number.
type IdentityUpdate struct {
	FirstName        *string
	LastName         *string
	Phone            *string
	MarketingConsent *bool
}

func validName(raw string) (string, error) {
	name := strings.TrimSpace(raw)
	if name == "" || utf8.RuneCountInString(name) > MaxNameLength {
		return "", ErrInvalidName
	}
	return name, nil
}

// ValidateIdentity merges update onto the stored identity. Names are trimmed and must
// not be blank when sent; a phone is normalized to E.164, and an empty phone clears it.
// It returns an error without a partial result.
func ValidateIdentity(update IdentityUpdate, stored Identity) (Identity, error) {
	merged := stored
	if update.FirstName != nil {
		name, err := validName(*update.FirstName)
		if err != nil {
			return Identity{}, fmt.Errorf("%w: first_name", err)
		}
		merged.FirstName = name
	}
	if update.LastName != nil {
		name, err := validName(*update.LastName)
		if err != nil {
			return Identity{}, fmt.Errorf("%w: last_name", err)
		}
		merged.LastName = name
	}
	if update.Phone != nil {
		if strings.TrimSpace(*update.Phone) == "" {
			merged.PhoneE164 = ""
		} else {
			normalized, err := phone.Normalize(*update.Phone)
			if err != nil {
				return Identity{}, fmt.Errorf("%w: %v", ErrInvalidPhone, err)
			}
			merged.PhoneE164 = normalized
		}
	}
	if update.MarketingConsent != nil {
		merged.MarketingConsent = *update.MarketingConsent
	}
	return merged, nil
}
