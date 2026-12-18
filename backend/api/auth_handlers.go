package api

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/AntVith/FinSight/backend/db/repository"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
	"github.com/AntVith/FinSight/backend/internal/phone"
)

// registrationEnabledFromEnv defaults to true when unset so local/dev keep working.
// Set REGISTRATION_ENABLED=false on production to close public signup.
func registrationEnabledFromEnv() bool {
	rawValue := strings.TrimSpace(strings.ToLower(os.Getenv("REGISTRATION_ENABLED")))
	if rawValue == "" {
		return true
	}
	return rawValue == "1" || rawValue == "true" || rawValue == "yes"
}

type tokenResponseEnvelope struct {
	Status       string               `json:"status"`
	AccessToken  string               `json:"access_token"`
	RefreshToken string               `json:"refresh_token"`
	TokenType    string               `json:"token_type"`
	ExpiresIn    int64                `json:"expires_in"`
	User         tokenUserSummaryLeaf `json:"user"`
}

type tokenUserSummaryLeaf struct {
	ID    int    `json:"id"`
	Email string `json:"email"`
}

type refreshRequestEnvelope struct {
	RefreshToken string `json:"refresh_token"`
}

type logoutRequestEnvelope struct {
	RefreshToken string `json:"refresh_token"`
}

type refreshTokenPairEnvelope struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	TokenType    string `json:"token_type"`
	ExpiresIn    int64  `json:"expires_in"`
}

// challengeEnvelope is the public shape of an open SMS challenge. It never carries tokens,
// the date of birth or the full phone number.
type challengeEnvelope struct {
	Status                   string `json:"status"`
	Purpose                  string `json:"purpose"`
	ChallengeToken           string `json:"challenge_token"`
	FactorType               string `json:"factor_type"`
	MaskedPhone              string `json:"masked_phone"`
	CodeExpiresInSeconds     int64  `json:"code_expires_in_seconds"`
	ResendAvailableInSeconds int64  `json:"resend_available_in_seconds"`
	VoIPWarning              bool   `json:"voip_warning"`
}

const (
	statusChallengeRequired = "challenge_required"
	statusAuthenticated     = "authenticated"

	// phoneDefaultRegion mirrors the region the auth service uses to read national-format numbers.
	phoneDefaultRegion = "US"

	invalidCodeMessage        = "That code is not correct or has expired."
	invalidCredentialsMessage = "Invalid email or password"
	resendCooldownRetryAfter  = 30 * time.Second
)

func newChallengeEnvelope(pending *finsightAuth.PendingResult) challengeEnvelope {
	return challengeEnvelope{
		Status:                   statusChallengeRequired,
		Purpose:                  pending.Purpose,
		ChallengeToken:           pending.ChallengeToken,
		FactorType:               pending.FactorType,
		MaskedPhone:              pending.MaskedPhone,
		CodeExpiresInSeconds:     pending.CodeExpiresInSeconds,
		ResendAvailableInSeconds: pending.ResendAvailableInSeconds,
		VoIPWarning:              pending.VoIPWarning,
	}
}

// writeTokenEnvelope answers with the bearer pair for tokens, loading the canonical email.
func writeTokenEnvelope(responseWriter http.ResponseWriter, request *http.Request, operation string, tokens *finsightAuth.TokenResult) {
	record, err := repository.GetUserByID(request.Context(), tokens.UserID)
	if err != nil || record == nil {
		if err != nil {
			log.Printf("%s: load user: %v", operation, err)
		}
		writeError(responseWriter, http.StatusInternalServerError, "could not load user profile")
		return
	}
	writeJSON(responseWriter, http.StatusOK, tokenResponseEnvelope{
		Status:       statusAuthenticated,
		AccessToken:  tokens.AccessToken,
		RefreshToken: tokens.RefreshToken,
		TokenType:    "Bearer",
		ExpiresIn:    tokens.ExpiresIn,
		User:         tokenUserSummaryLeaf{ID: tokens.UserID, Email: record.Email},
	})
}

// writeChallengeFlowError maps service and repository errors for the SMS flow to HTTP.
// Credential and code failures share one generic body each so they cannot be told apart.
func writeChallengeFlowError(responseWriter http.ResponseWriter, operation string, err error) {
	switch {
	case errors.Is(err, repository.ErrEmailTaken):
		writeError(responseWriter, http.StatusConflict, "email already registered")
	case errors.Is(err, finsightAuth.ErrUnderage):
		writeError(responseWriter, http.StatusBadRequest, "You must be 18 or older to create an account")
	case errors.Is(err, finsightAuth.ErrInvalidDateOfBirth):
		writeError(responseWriter, http.StatusBadRequest, "enter a valid date of birth")
	case errors.Is(err, finsightAuth.ErrTermsNotAccepted),
		errors.Is(err, finsightAuth.ErrNameRequired),
		errors.Is(err, finsightAuth.ErrInvalidEmail),
		errors.Is(err, finsightAuth.ErrPasswordTooShort):
		writeError(responseWriter, http.StatusBadRequest, err.Error())
	case errors.Is(err, phone.ErrUnsupportedRegion):
		writeError(responseWriter, http.StatusBadRequest, "only US and Canadian phone numbers are supported")
	case errors.Is(err, phone.ErrLandline):
		writeError(responseWriter, http.StatusBadRequest, "landline numbers cannot receive text messages")
	case errors.Is(err, phone.ErrInvalid):
		writeError(responseWriter, http.StatusBadRequest, "enter a valid US or Canadian phone number")
	case errors.Is(err, finsightAuth.ErrInvalidCredentials):
		writeError(responseWriter, http.StatusUnauthorized, invalidCredentialsMessage)
	case errors.Is(err, finsightAuth.ErrInvalidCode), errors.Is(err, finsightAuth.ErrInvalidChallenge):
		writeError(responseWriter, http.StatusUnauthorized, invalidCodeMessage)
	case errors.Is(err, finsightAuth.ErrResendTooSoon):
		writeTooManyRequests(responseWriter, "Please wait before requesting another code.", resendCooldownRetryAfter)
	case errors.Is(err, finsightAuth.ErrTooManyCodes):
		writeTooManyRequests(responseWriter, "Too many codes requested for this phone, try again later.", time.Hour)
	default:
		// ErrSMSNotConfigured and every unexpected failure stay generic for the client.
		log.Printf("%s: %v", operation, err)
		writeError(responseWriter, http.StatusInternalServerError, operationFailureMessage(operation))
	}
}

// writeSignupCodeError answers a signup-flow code failure. A wrong code is 400, not 401, because
// the client's 401 interceptor would otherwise try a token refresh and redirect to login.
func writeSignupCodeError(responseWriter http.ResponseWriter, operation string, err error) {
	if errors.Is(err, finsightAuth.ErrInvalidCode) || errors.Is(err, finsightAuth.ErrInvalidChallenge) {
		writeError(responseWriter, http.StatusBadRequest, invalidCodeMessage)
		return
	}
	writeChallengeFlowError(responseWriter, operation, err)
}

func operationFailureMessage(operation string) string {
	switch operation {
	case "auth register":
		return "registration failed"
	case "auth login":
		return "login failed"
	default:
		return "verification failed"
	}
}

func authRegisterPOST(authService *finsightAuth.Service) http.HandlerFunc {
	type registerRequestEnvelope struct {
		Email                     string `json:"email"`
		Password                  string `json:"password"`
		FirstName                 string `json:"first_name"`
		LastName                  string `json:"last_name"`
		Phone                     string `json:"phone"`
		DateOfBirth               string `json:"date_of_birth"`
		TermsAccepted             bool   `json:"terms_accepted"`
		AgeConsentPersonalization bool   `json:"age_consent_personalization"`
		MarketingConsent          bool   `json:"marketing_consent"`
	}

	return func(responseWriter http.ResponseWriter, request *http.Request) {
		if !registrationEnabledFromEnv() {
			writeError(responseWriter, http.StatusForbidden, "registration is disabled")
			return
		}

		var decoded registerRequestEnvelope
		if err := json.NewDecoder(request.Body).Decode(&decoded); err != nil {
			writeError(responseWriter, http.StatusBadRequest, "invalid request body")
			return
		}

		normalizedEmail := strings.TrimSpace(decoded.Email)
		if normalizedEmail == "" || strings.TrimSpace(decoded.Password) == "" {
			writeError(responseWriter, http.StatusBadRequest, "email and password are required")
			return
		}

		// Limit by normalized number so formatting variants and several accounts share one budget.
		// Unparseable numbers skip the limiter; the service rejects them with a 400 and sends nothing.
		if normalizedPhone, normalizeErr := phone.Normalize(decoded.Phone, phoneDefaultRegion); normalizeErr == nil {
			if !authPhoneSendLimiter.Allow("phone:" + normalizedPhone.E164) {
				writeTooManyRequests(responseWriter, "Too many codes requested for this phone, try again later.", time.Hour)
				return
			}
		}

		pending, err := authService.RegisterPending(request.Context(), finsightAuth.RegisterInput{
			Email:                     normalizedEmail,
			Password:                  decoded.Password,
			FirstName:                 decoded.FirstName,
			LastName:                  decoded.LastName,
			Phone:                     decoded.Phone,
			DateOfBirth:               decoded.DateOfBirth,
			TermsAccepted:             decoded.TermsAccepted,
			AgeConsentPersonalization: decoded.AgeConsentPersonalization,
			MarketingConsent:          decoded.MarketingConsent,
		})
		if err != nil {
			writeChallengeFlowError(responseWriter, "auth register", err)
			return
		}

		writeJSON(responseWriter, http.StatusCreated, newChallengeEnvelope(pending))
	}
}

func authLoginPOST(authService *finsightAuth.Service) http.HandlerFunc {
	type loginRequestEnvelope struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}

	return func(responseWriter http.ResponseWriter, request *http.Request) {
		var decoded loginRequestEnvelope
		if err := json.NewDecoder(request.Body).Decode(&decoded); err != nil {
			writeError(responseWriter, http.StatusBadRequest, "invalid request body")
			return
		}

		normalizedEmail := strings.TrimSpace(decoded.Email)
		if normalizedEmail == "" || strings.TrimSpace(decoded.Password) == "" {
			writeError(responseWriter, http.StatusBadRequest, "email and password are required")
			return
		}

		result, err := authService.LoginWithChallenge(request.Context(), normalizedEmail, decoded.Password)
		if err != nil {
			writeChallengeFlowError(responseWriter, "auth login", err)
			return
		}
		if result.Challenge != nil {
			writeJSON(responseWriter, http.StatusOK, newChallengeEnvelope(result.Challenge))
			return
		}
		writeTokenEnvelope(responseWriter, request, "auth login", result.Tokens)
	}
}

type verifyCodeRequestEnvelope struct {
	ChallengeToken string `json:"challenge_token"`
	Code           string `json:"code"`
}

// authVerifyCodePOST finishes a challenge with verify, which is the service call for the flow.
func authVerifyCodePOST(operation string, verify func(ctx context.Context, challengeToken, code string) (*finsightAuth.TokenResult, error)) http.HandlerFunc {
	return func(responseWriter http.ResponseWriter, request *http.Request) {
		var decoded verifyCodeRequestEnvelope
		if err := json.NewDecoder(request.Body).Decode(&decoded); err != nil {
			writeError(responseWriter, http.StatusBadRequest, "invalid request body")
			return
		}
		if strings.TrimSpace(decoded.ChallengeToken) == "" || strings.TrimSpace(decoded.Code) == "" {
			writeError(responseWriter, http.StatusBadRequest, "challenge_token and code are required")
			return
		}

		tokens, err := verify(request.Context(), decoded.ChallengeToken, decoded.Code)
		if err != nil {
			if operation == "auth verify phone" {
				writeSignupCodeError(responseWriter, operation, err)
			} else {
				writeChallengeFlowError(responseWriter, operation, err)
			}
			return
		}
		writeTokenEnvelope(responseWriter, request, operation, tokens)
	}
}

func authVerifyPhonePOST(authService *finsightAuth.Service) http.HandlerFunc {
	return authVerifyCodePOST("auth verify phone", authService.VerifyPhone)
}

func authLoginVerifyPOST(authService *finsightAuth.Service) http.HandlerFunc {
	return authVerifyCodePOST("auth login verify", authService.VerifyLoginChallenge)
}

// challengeRateLimitKey identifies a challenge without storing the token itself.
func challengeRateLimitKey(challengeToken string) string {
	digest := sha256.Sum256([]byte(challengeToken))
	return "challenge:" + hex.EncodeToString(digest[:8])
}

func authResendCodePOST(authService *finsightAuth.Service) http.HandlerFunc {
	return func(responseWriter http.ResponseWriter, request *http.Request) {
		var decoded verifyCodeRequestEnvelope
		if err := json.NewDecoder(request.Body).Decode(&decoded); err != nil {
			writeError(responseWriter, http.StatusBadRequest, "invalid request body")
			return
		}
		if strings.TrimSpace(decoded.ChallengeToken) == "" {
			writeError(responseWriter, http.StatusBadRequest, "challenge_token is required")
			return
		}
		if !authResendChallengeLimiter.Allow(challengeRateLimitKey(decoded.ChallengeToken)) {
			writeTooManyRequests(responseWriter, "Too many codes requested for this phone, try again later.", time.Hour)
			return
		}

		pending, err := authService.ResendCode(request.Context(), decoded.ChallengeToken)
		if err != nil {
			writeSignupCodeError(responseWriter, "auth resend code", err)
			return
		}
		writeJSON(responseWriter, http.StatusOK, newChallengeEnvelope(pending))
	}
}

func authRefreshPOST(authService *finsightAuth.Service) http.HandlerFunc {
	return func(responseWriter http.ResponseWriter, request *http.Request) {
		var decoded refreshRequestEnvelope
		if err := json.NewDecoder(request.Body).Decode(&decoded); err != nil {
			writeError(responseWriter, http.StatusBadRequest, "invalid request body")
			return
		}

		accessPlain, rotatedRefreshPlain, expiresInSeconds, err := authService.Refresh(request.Context(), decoded.RefreshToken)
		if errors.Is(err, finsightAuth.ErrInvalidRefreshToken) {
			writeError(responseWriter, http.StatusUnauthorized, "invalid refresh token")
			return
		}
		if err != nil {
			log.Printf("auth refresh: %v", err)
			writeError(responseWriter, http.StatusInternalServerError, "token refresh failed")
			return
		}

		writeJSON(responseWriter, http.StatusOK, refreshTokenPairEnvelope{
			AccessToken:  accessPlain,
			RefreshToken: rotatedRefreshPlain,
			TokenType:    "Bearer",
			ExpiresIn:    expiresInSeconds,
		})
	}
}

func authLogoutPOST(authService *finsightAuth.Service) http.HandlerFunc {
	return func(responseWriter http.ResponseWriter, request *http.Request) {
		var decoded logoutRequestEnvelope
		if err := json.NewDecoder(request.Body).Decode(&decoded); err != nil {
			writeError(responseWriter, http.StatusBadRequest, "invalid request body")
			return
		}

		logoutErr := authService.LogoutRevoke(request.Context(), decoded.RefreshToken)
		if errors.Is(logoutErr, finsightAuth.ErrInvalidRefreshToken) {
			writeError(responseWriter, http.StatusBadRequest, "refresh_token is required")
			return
		}
		if logoutErr != nil {
			log.Printf("auth logout: %v", logoutErr)
			writeError(responseWriter, http.StatusInternalServerError, "logout failed")
			return
		}

		responseWriter.WriteHeader(http.StatusNoContent)
	}
}
