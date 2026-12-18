package api

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/AntVith/FinSight/backend/db/repository"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
	"github.com/AntVith/FinSight/backend/internal/phone"
	"github.com/AntVith/FinSight/backend/internal/profile"
)

// profileEnvelope is the owner-only profile view. The date of birth and full phone are
// never included; age is derived at read time.
type profileEnvelope struct {
	FirstName                 string   `json:"first_name"`
	LastName                  string   `json:"last_name"`
	Email                     string   `json:"email"`
	MaskedPhone               *string  `json:"masked_phone"`
	PhoneVerified             bool     `json:"phone_verified"`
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
		PhoneVerified:             user.PhoneVerifiedAt != nil,
		AgeConsentPersonalization: user.AgeConsentPersonalization,
		MarketingConsent:          user.MarketingConsent,
		EmploymentStatus:          nullableString(user.EmploymentStatus),
		IncomeRange:               nullableString(user.IncomeRange),
		ReferralSource:            nullableString(user.ReferralSource),
		FinancialGoals:            append([]string{}, user.FinancialGoals...),
		ProfilePromptSkipCount:    user.ProfilePromptSkipCount,
		ProfileCompleted:          answers.HasAny(),
	}
	if user.PhoneE164 != "" {
		masked := phone.Mask(user.PhoneE164)
		envelope.MaskedPhone = &masked
	}
	if user.DateOfBirth != nil {
		age := finsightAuth.DeriveAge(*user.DateOfBirth, now)
		bracket := finsightAuth.AgeBracket(age)
		envelope.Age, envelope.AgeBracket = &age, &bracket
	}
	envelope.ShowProfilePrompt = user.ProfilePromptSkipCount < profile.MaxProfilePromptSkips &&
		!envelope.ProfileCompleted && envelope.PhoneVerified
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
	if err := repository.SaveProfileState(request.Context(), user.ID, repository.ProfileState{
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
	return "one or more profile values are not allowed"
}

type addPhoneRequest struct {
	Phone string `json:"phone"`
	Code  string `json:"code"`
}

type addPhoneStartedEnvelope struct {
	MaskedPhone              string `json:"masked_phone"`
	CodeExpiresInSeconds     int64  `json:"code_expires_in_seconds"`
	ResendAvailableInSeconds int64  `json:"resend_available_in_seconds"`
	VoIPWarning              bool   `json:"voip_warning"`
}

// writeAddPhoneError maps add-phone failures. A wrong code is 400, not 401, because a 401
// on an authenticated route would trigger the client's token refresh.
func writeAddPhoneError(responseWriter http.ResponseWriter, operation string, err error) {
	if errors.Is(err, finsightAuth.ErrPhoneAlreadyVerified) {
		writeError(responseWriter, http.StatusConflict, "this account already has a verified phone")
		return
	}
	if errors.Is(err, finsightAuth.ErrInvalidCode) || errors.Is(err, finsightAuth.ErrInvalidChallenge) {
		writeError(responseWriter, http.StatusBadRequest, invalidCodeMessage)
		return
	}
	writeChallengeFlowError(responseWriter, operation, err)
}

func addPhoneStartHandler(authService *finsightAuth.Service) http.HandlerFunc {
	return func(responseWriter http.ResponseWriter, request *http.Request) {
		userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(request.Context())
		if !authenticated {
			writeError(responseWriter, http.StatusUnauthorized, "unauthorized")
			return
		}
		var decoded addPhoneRequest
		if err := json.NewDecoder(request.Body).Decode(&decoded); err != nil {
			writeError(responseWriter, http.StatusBadRequest, "invalid request body")
			return
		}
		// Limit by normalized number; unparseable numbers skip the limiter and fail validation in the service.
		if normalizedPhone, normalizeErr := phone.Normalize(decoded.Phone, phoneDefaultRegion); normalizeErr == nil {
			if !authPhoneSendLimiter.Allow("phone:" + normalizedPhone.E164) {
				writeTooManyRequests(responseWriter, "Too many codes requested for this phone, try again later.", time.Hour)
				return
			}
		}
		pending, err := authService.StartAddPhone(request.Context(), userIdentifier, decoded.Phone)
		if err != nil {
			writeAddPhoneError(responseWriter, "profile add phone", err)
			return
		}
		writeJSON(responseWriter, http.StatusOK, addPhoneStartedEnvelope{
			MaskedPhone:              pending.MaskedPhone,
			CodeExpiresInSeconds:     pending.CodeExpiresInSeconds,
			ResendAvailableInSeconds: pending.ResendAvailableInSeconds,
			VoIPWarning:              pending.VoIPWarning,
		})
	}
}

func addPhoneVerifyHandler(authService *finsightAuth.Service) http.HandlerFunc {
	return func(responseWriter http.ResponseWriter, request *http.Request) {
		userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(request.Context())
		if !authenticated {
			writeError(responseWriter, http.StatusUnauthorized, "unauthorized")
			return
		}
		var decoded addPhoneRequest
		if err := json.NewDecoder(request.Body).Decode(&decoded); err != nil {
			writeError(responseWriter, http.StatusBadRequest, "invalid request body")
			return
		}
		if strings.TrimSpace(decoded.Phone) == "" || strings.TrimSpace(decoded.Code) == "" {
			writeError(responseWriter, http.StatusBadRequest, "phone and code are required")
			return
		}
		if err := authService.VerifyAddPhone(request.Context(), userIdentifier, decoded.Phone, decoded.Code); err != nil {
			writeAddPhoneError(responseWriter, "profile verify phone", err)
			return
		}
		user := loadProfileUser(responseWriter, request, "profile verify phone")
		if user == nil {
			return
		}
		writeJSON(responseWriter, http.StatusOK, newProfileEnvelope(user, time.Now()))
	}
}
