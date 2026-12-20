package api

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"time"

	"github.com/AntVith/FinSight/backend/db/repository"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
	"github.com/AntVith/FinSight/backend/internal/profile"
)

// profileEnvelope is the owner-only profile view. The date of birth is never included and
// age is derived at read time. The phone is the owner's own unverified number.
type profileEnvelope struct {
	FirstName                 string   `json:"first_name"`
	LastName                  string   `json:"last_name"`
	Email                     string   `json:"email"`
	Phone                     *string  `json:"phone"`
	Age                       *int     `json:"age"`
	AgeBracket                *string  `json:"age_bracket"`
	AgeConsentPersonalization bool     `json:"age_consent_personalization"`
	MarketingConsent          bool     `json:"marketing_consent"`
	EmploymentStatus          *string  `json:"employment_status"`
	IncomeRange               *string  `json:"income_range"`
	ReferralSource            *string  `json:"referral_source"`
	FinancialGoals            []string `json:"financial_goals"`
	ProfilePromptSkipCount    int      `json:"profile_prompt_skip_count"`
	ProfileCompleted          bool     `json:"profile_completed"`
	ShowProfilePrompt         bool     `json:"show_profile_prompt"`
}

func nullableString(value string) *string {
	if value == "" {
		return nil
	}
	return &value
}

func newProfileEnvelope(user *repository.User, now time.Time) profileEnvelope {
	answers := storedAnswers(user)
	envelope := profileEnvelope{
		FirstName:                 user.FirstName,
		LastName:                  user.LastName,
		Email:                     user.Email,
		Phone:                     nullableString(user.PhoneE164),
		AgeConsentPersonalization: user.AgeConsentPersonalization,
		MarketingConsent:          user.MarketingConsent,
		EmploymentStatus:          nullableString(user.EmploymentStatus),
		IncomeRange:               nullableString(user.IncomeRange),
		ReferralSource:            nullableString(user.ReferralSource),
		FinancialGoals:            append([]string{}, user.FinancialGoals...),
		ProfilePromptSkipCount:    user.ProfilePromptSkipCount,
		ProfileCompleted:          answers.HasAny(),
	}
	if user.DateOfBirth != nil {
		age := finsightAuth.DeriveAge(*user.DateOfBirth, now)
		bracket := finsightAuth.AgeBracket(age)
		envelope.Age, envelope.AgeBracket = &age, &bracket
	}
	envelope.ShowProfilePrompt = user.ProfilePromptSkipCount < profile.MaxProfilePromptSkips &&
		!envelope.ProfileCompleted
	return envelope
}

func storedAnswers(user *repository.User) profile.Answers {
	return profile.Answers{
		EmploymentStatus: user.EmploymentStatus,
		IncomeRange:      user.IncomeRange,
		ReferralSource:   user.ReferralSource,
		FinancialGoals:   user.FinancialGoals,
	}
}

// loadProfileUser resolves the token's user. It writes the error response and returns nil on failure.
func loadProfileUser(responseWriter http.ResponseWriter, request *http.Request, operation string) *repository.User {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(request.Context())
	if !authenticated {
		writeError(responseWriter, http.StatusUnauthorized, "unauthorized")
		return nil
	}
	user, err := repository.GetUserDetailsByID(request.Context(), userIdentifier)
	if err != nil {
		log.Printf("%s: load user: %v", operation, err)
		writeError(responseWriter, http.StatusInternalServerError, "could not load profile")
		return nil
	}
	if user == nil {
		writeError(responseWriter, http.StatusUnauthorized, "unauthorized")
		return nil
	}
	return user
}

func getProfileHandler(responseWriter http.ResponseWriter, request *http.Request) {
	user := loadProfileUser(responseWriter, request, "profile get")
	if user == nil {
		return
	}
	writeJSON(responseWriter, http.StatusOK, newProfileEnvelope(user, time.Now()))
}

type profileUpdateRequest struct {
	EmploymentStatus          *string   `json:"employment_status"`
	IncomeRange               *string   `json:"income_range"`
	ReferralSource            *string   `json:"referral_source"`
	FinancialGoals            *[]string `json:"financial_goals"`
	AgeConsentPersonalization *bool     `json:"age_consent_personalization"`
	MarketingConsent          *bool     `json:"marketing_consent"`
	FirstName                 *string   `json:"first_name"`
	LastName                  *string   `json:"last_name"`
	Phone                     *string   `json:"phone"`
	Skipped                   bool      `json:"skipped"`
}

func putProfileHandler(responseWriter http.ResponseWriter, request *http.Request) {
	user := loadProfileUser(responseWriter, request, "profile update")
	if user == nil {
		return
	}
	var decoded profileUpdateRequest
	if err := json.NewDecoder(request.Body).Decode(&decoded); err != nil {
		writeError(responseWriter, http.StatusBadRequest, "invalid request body")
		return
	}

	if decoded.Skipped {
		skips, err := repository.IncrementProfilePromptSkipCapped(request.Context(), user.ID, profile.MaxProfilePromptSkips)
		if err != nil {
			log.Printf("profile update: record skip: %v", err)
			writeError(responseWriter, http.StatusInternalServerError, "could not update profile")
			return
		}
		user.ProfilePromptSkipCount = skips
		writeJSON(responseWriter, http.StatusOK, newProfileEnvelope(user, time.Now()))
		return
	}

	result, err := profile.Validate(profile.Update{
		EmploymentStatus:          decoded.EmploymentStatus,
		IncomeRange:               decoded.IncomeRange,
		ReferralSource:            decoded.ReferralSource,
		FinancialGoals:            decoded.FinancialGoals,
		AgeConsentPersonalization: decoded.AgeConsentPersonalization,
	}, user.AgeConsentPersonalization, storedAnswers(user))
	if err != nil {
		writeError(responseWriter, http.StatusBadRequest, profileValidationMessage(err))
		return
	}
	identity, err := profile.ValidateIdentity(profile.IdentityUpdate{
		FirstName:        decoded.FirstName,
		LastName:         decoded.LastName,
		Phone:            decoded.Phone,
		MarketingConsent: decoded.MarketingConsent,
	}, profile.Identity{
		FirstName:        user.FirstName,
		LastName:         user.LastName,
		PhoneE164:        user.PhoneE164,
		MarketingConsent: user.MarketingConsent,
	})
	if err != nil {
		writeError(responseWriter, http.StatusBadRequest, profileValidationMessage(err))
		return
	}
	if err := repository.SaveProfileState(request.Context(), user.ID, repository.ProfileState{
		FirstName:                 identity.FirstName,
		LastName:                  identity.LastName,
		PhoneE164:                 identity.PhoneE164,
		MarketingConsent:          identity.MarketingConsent,
		AgeConsentPersonalization: result.Consent,
		EmploymentStatus:          result.Answers.EmploymentStatus,
		IncomeRange:               result.Answers.IncomeRange,
		ReferralSource:            result.Answers.ReferralSource,
		FinancialGoals:            result.Answers.FinancialGoals,
	}); err != nil {
		log.Printf("profile update: save: %v", err)
		writeError(responseWriter, http.StatusInternalServerError, "could not update profile")
		return
	}
	user.FirstName, user.LastName = identity.FirstName, identity.LastName
	user.PhoneE164, user.MarketingConsent = identity.PhoneE164, identity.MarketingConsent
	user.AgeConsentPersonalization = result.Consent
	user.EmploymentStatus = result.Answers.EmploymentStatus
	user.IncomeRange = result.Answers.IncomeRange
	user.ReferralSource = result.Answers.ReferralSource
	user.FinancialGoals = result.Answers.FinancialGoals
	writeJSON(responseWriter, http.StatusOK, newProfileEnvelope(user, time.Now()))
}

func profileValidationMessage(err error) string {
	if errors.Is(err, profile.ErrConsentRequired) {
		return "personalization consent is required to save profile answers"
	}
	if errors.Is(err, profile.ErrInvalidPhone) {
		return "enter a valid US or Canadian phone number"
	}
	if errors.Is(err, profile.ErrInvalidName) {
		return "first and last name cannot be blank"
	}
	return "one or more profile values are not allowed"
}
