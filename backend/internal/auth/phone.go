package auth

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"math/big"
	"strconv"
	"strings"
	"time"

	"github.com/AntVith/FinSight/backend/db/repository"
	"github.com/AntVith/FinSight/backend/internal/phone"
	"github.com/AntVith/FinSight/backend/internal/sms"
)

// FactorTypeSMS names the second factor delivered by text message.
const FactorTypeSMS = "sms"

// Verification purposes, stored in phone_verifications.purpose.
const (
	purposeSignup = "signup"
	purposeLogin  = "login"
	// purposeAddPhone verifies a number added from an authenticated session.
	purposeAddPhone = "add_phone"
)

const (
	codeDigits           = 6
	codeTTL              = 10 * time.Minute
	maxCodeAttempts      = 5
	resendCooldown       = 30 * time.Second
	maxSendsPerHour      = 5
	challengeTTL         = 30 * time.Minute
	termsVersion         = "v1-sandbox"
	signupSMSBodyFormat  = "Your FinSight code is %s. It expires in 10 minutes."
	codeKeyLabel         = "finsight/phone-code/v1"
	challengeKeyLabel    = "finsight/challenge/v1"
	defaultPhoneRegion   = "US"
	challengeFieldsCount = 3
)

var (
	// ErrInvalidCode is the single generic failure for a wrong, expired, used or locked code.
	ErrInvalidCode = errors.New("code is not correct or has expired")
	// ErrInvalidChallenge means the challenge token is malformed, forged or expired.
	ErrInvalidChallenge = errors.New("invalid or expired challenge")
	// ErrResendTooSoon means a code was sent less than the cooldown ago.
	ErrResendTooSoon = errors.New("please wait before requesting another code")
	// ErrTooManyCodes means the per-phone hourly send limit was reached.
	ErrTooManyCodes = errors.New("too many codes requested for this phone, try again later")
	// ErrTermsNotAccepted means the terms checkbox was not ticked.
	ErrTermsNotAccepted = errors.New("terms must be accepted")
	// ErrNameRequired means first or last name is blank.
	ErrNameRequired = errors.New("first and last name are required")
	// ErrInvalidEmail means the email has no usable shape.
	ErrInvalidEmail = errors.New("invalid email address")
	// ErrPhoneAlreadyVerified means the account already has a verified phone.
	ErrPhoneAlreadyVerified = errors.New("phone already verified")
	// ErrSMSNotConfigured means no sender was installed on the service.
	ErrSMSNotConfigured = errors.New("auth: sms sender not configured")
)

// RegisterInput carries the signup fields. DateOfBirth is YYYY-MM-DD.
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

// PendingResult describes an open verification challenge. It never contains tokens.
type PendingResult struct {
	UserID int
	// Purpose is "signup" or "login" and tells the client which verify route finishes the challenge.
	Purpose                  string
	ChallengeToken           string
	FactorType               string
	MaskedPhone              string
	CodeExpiresInSeconds     int64
	ResendAvailableInSeconds int64
	// VoIPWarning is true when the number is VoIP and codes may be less reliable.
	VoIPWarning bool
}

// TokenResult is an issued bearer plus refresh pair.
type TokenResult struct {
	AccessToken  string
	RefreshToken string
	ExpiresIn    int64
	UserID       int
}

// LoginResult holds exactly one of Tokens or Challenge.
type LoginResult struct {
	Tokens    *TokenResult
	Challenge *PendingResult
}

// SetSMSSender installs the provider used to deliver codes.
func (service *Service) SetSMSSender(sender sms.SMSSender) { service.sender = sender }

func (service *Service) currentTime() time.Time {
	if service.clock != nil {
		return service.clock()
	}
	return time.Now()
}

func (service *Service) newCode() (string, error) {
	if service.codeGenerator != nil {
		return service.codeGenerator()
	}
	return randomCode()
}

// randomCode returns a uniformly random zero-padded 6-digit code from crypto/rand.
func randomCode() (string, error) {
	limit := big.NewInt(1_000_000)
	value, err := rand.Int(rand.Reader, limit)
	if err != nil {
		return "", fmt.Errorf("auth: generate code: %w", err)
	}
	return fmt.Sprintf("%0*d", codeDigits, value.Int64()), nil
}

// derivedKey separates code hashing and challenge signing keys from the JWT signing key.
func (service *Service) derivedKey(label string) []byte {
	mac := hmac.New(sha256.New, service.jwtSecret)
	mac.Write([]byte(label))
	return mac.Sum(nil)
}

func (service *Service) hashCode(userID int, purpose, salt, code string) string {
	mac := hmac.New(sha256.New, service.derivedKey(codeKeyLabel))
	mac.Write([]byte(strconv.Itoa(userID) + "|" + purpose + "|" + salt + "|" + code))
	return hex.EncodeToString(mac.Sum(nil))
}

func (service *Service) signChallenge(userID int, purpose string, expires time.Time) string {
	payload := strconv.Itoa(userID) + ":" + purpose + ":" + strconv.FormatInt(expires.Unix(), 10)
	mac := hmac.New(sha256.New, service.derivedKey(challengeKeyLabel))
	mac.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString([]byte(payload)) + "." + hex.EncodeToString(mac.Sum(nil))
}

// parseChallenge validates signature and expiry and returns the user and purpose.
func (service *Service) parseChallenge(token string) (userID int, purpose string, err error) {
	encoded, signature, found := strings.Cut(token, ".")
	if !found {
		return 0, "", ErrInvalidChallenge
	}
	payloadBytes, decodeErr := base64.RawURLEncoding.DecodeString(encoded)
	if decodeErr != nil {
		return 0, "", ErrInvalidChallenge
	}
	mac := hmac.New(sha256.New, service.derivedKey(challengeKeyLabel))
	mac.Write(payloadBytes)
	if !hmac.Equal([]byte(hex.EncodeToString(mac.Sum(nil))), []byte(signature)) {
		return 0, "", ErrInvalidChallenge
	}
	fields := strings.Split(string(payloadBytes), ":")
	if len(fields) != challengeFieldsCount {
		return 0, "", ErrInvalidChallenge
	}
	userID, idErr := strconv.Atoi(fields[0])
	expiresUnix, expErr := strconv.ParseInt(fields[2], 10, 64)
	if idErr != nil || expErr != nil || (fields[1] != purposeSignup && fields[1] != purposeLogin) {
		return 0, "", ErrInvalidChallenge
	}
	if !service.currentTime().Before(time.Unix(expiresUnix, 0)) {
		return 0, "", ErrInvalidChallenge
	}
	return userID, fields[1], nil
}

// sendCode enforces the cooldown and hourly limit, retires older codes, stores a hashed
// replacement and delivers it. The code and full number never appear in errors or logs.
func (service *Service) sendCode(ctx context.Context, userID int, phoneE164, purpose string) error {
	if service.sender == nil {
		return ErrSMSNotConfigured
	}
	now := service.currentTime()

	latest, err := repository.GetLatestActivePhoneVerification(ctx, userID, phoneE164, purpose, now)
	if err != nil {
		return fmt.Errorf("auth: check resend cooldown: %w", err)
	}
	if latest != nil && now.Sub(latest.CreatedAt) < resendCooldown {
		return ErrResendTooSoon
	}
	sends, err := repository.CountPhoneVerificationSendsSince(ctx, phoneE164, now.Add(-time.Hour))
	if err != nil {
		return fmt.Errorf("auth: count recent sends: %w", err)
	}
	if sends >= maxSendsPerHour {
		return ErrTooManyCodes
	}

	code, err := service.newCode()
	if err != nil {
		return err
	}
	saltBytes := make([]byte, 16)
	if _, err := rand.Read(saltBytes); err != nil {
		return fmt.Errorf("auth: generate salt: %w", err)
	}
	salt := hex.EncodeToString(saltBytes)

	if err := repository.InvalidatePhoneVerifications(ctx, userID, purpose, now); err != nil {
		return fmt.Errorf("auth: invalidate previous codes: %w", err)
	}
	if _, err := repository.InsertPhoneVerification(ctx, repository.PhoneVerification{
		UserID:    userID,
		Purpose:   purpose,
		PhoneE164: phoneE164,
		CodeHash:  service.hashCode(userID, purpose, salt, code),
		Salt:      salt,
		ExpiresAt: now.Add(codeTTL),
	}); err != nil {
		return fmt.Errorf("auth: store code: %w", err)
	}
	if err := service.sender.Send(ctx, phoneE164, fmt.Sprintf(signupSMSBodyFormat, code)); err != nil {
		return fmt.Errorf("auth: deliver code: %w", err)
	}
	return nil
}

// checkCode validates a submitted code and consumes it on success. Every failure is the
// same ErrInvalidCode so callers cannot tell expired from wrong from locked.
func (service *Service) checkCode(ctx context.Context, userID int, phoneE164, purpose, submitted string) error {
	now := service.currentTime()
	active, err := repository.GetLatestActivePhoneVerification(ctx, userID, phoneE164, purpose, now)
	if err != nil {
		return fmt.Errorf("auth: load code: %w", err)
	}
	if active == nil || active.Attempts >= maxCodeAttempts {
		return ErrInvalidCode
	}
	// Every guess claims one attempt in the database first, so concurrent guesses cannot
	// exceed the cap between the read above and the write.
	if _, claimed, err := repository.ClaimPhoneVerificationAttempt(ctx, active.ID, maxCodeAttempts); err != nil {
		return fmt.Errorf("auth: record attempt: %w", err)
	} else if !claimed {
		return ErrInvalidCode
	}
	expected := service.hashCode(userID, purpose, active.Salt, strings.TrimSpace(submitted))
	if !hmac.Equal([]byte(expected), []byte(active.CodeHash)) {
		return ErrInvalidCode
	}
	consumed, err := repository.ConsumePhoneVerification(ctx, active.ID, now)
	if err != nil {
		return fmt.Errorf("auth: consume code: %w", err)
	}
	if !consumed {
		return ErrInvalidCode
	}
	return nil
}

func (service *Service) pendingResult(userID int, phoneE164, purpose string, voip bool, resendIn time.Duration) *PendingResult {
	return &PendingResult{
		UserID:                   userID,
		Purpose:                  purpose,
		ChallengeToken:           service.signChallenge(userID, purpose, service.currentTime().Add(challengeTTL)),
		FactorType:               FactorTypeSMS,
		MaskedPhone:              phone.Mask(phoneE164),
		CodeExpiresInSeconds:     int64(codeTTL / time.Second),
		ResendAvailableInSeconds: int64(resendIn / time.Second),
		VoIPWarning:              voip,
	}
}

// RegisterPending validates the signup, creates a user whose phone is unverified, sends a
// code and returns a challenge. No tokens are issued until VerifyPhone succeeds. Nothing is
// stored when validation fails.
func (service *Service) RegisterPending(ctx context.Context, input RegisterInput) (*PendingResult, error) {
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
	normalized, err := phone.Normalize(input.Phone, defaultPhoneRegion)
	if err != nil {
		return nil, fmt.Errorf("auth: phone: %w", err)
	}
	if service.sender == nil {
		return nil, ErrSMSNotConfigured
	}

	passwordHash, err := hashPassword(input.Password, service.bcryptCost)
	if err != nil {
		return nil, err
	}
	userID, err := repository.CreateUserPending(ctx, repository.PendingUser{
		Email:                     input.Email,
		PasswordHash:              string(passwordHash),
		FirstName:                 firstName,
		LastName:                  lastName,
		PhoneE164:                 normalized.E164,
		DateOfBirth:               dateOfBirth,
		AgeConsentPersonalization: input.AgeConsentPersonalization,
		MarketingConsent:          input.MarketingConsent,
		TermsAcceptedVersion:      termsVersion,
		TermsAcceptedAt:           now,
	})
	if err != nil {
		return nil, err
	}
	if err := service.sendCode(ctx, userID, normalized.E164, purposeSignup); err != nil {
		return nil, err
	}
	return service.pendingResult(userID, normalized.E164, purposeSignup, normalized.VoIP, resendCooldown), nil
}

// loadChallengeUser resolves a challenge token to its user and phone for the expected purposes.
func (service *Service) loadChallengeUser(ctx context.Context, token string, allowed ...string) (*repository.User, string, error) {
	userID, purpose, err := service.parseChallenge(token)
	if err != nil {
		return nil, "", err
	}
	permitted := false
	for _, candidate := range allowed {
		if candidate == purpose {
			permitted = true
		}
	}
	if !permitted {
		return nil, "", ErrInvalidChallenge
	}
	user, err := repository.GetUserDetailsByID(ctx, userID)
	if err != nil {
		return nil, "", fmt.Errorf("auth: load challenge user: %w", err)
	}
	if user == nil || user.PhoneE164 == "" {
		return nil, "", ErrInvalidChallenge
	}
	return user, purpose, nil
}

// VerifyPhone confirms the signup code, marks the phone verified and issues tokens. A code
// works once.
func (service *Service) VerifyPhone(ctx context.Context, challengeToken, code string) (*TokenResult, error) {
	user, purpose, err := service.loadChallengeUser(ctx, challengeToken, purposeSignup)
	if err != nil {
		return nil, err
	}
	if user.PhoneVerifiedAt != nil {
		return nil, ErrInvalidChallenge
	}
	if err := service.checkCode(ctx, user.ID, user.PhoneE164, purpose, code); err != nil {
		return nil, err
	}
	if err := repository.MarkPhoneVerified(ctx, user.ID, service.currentTime()); err != nil {
		return nil, fmt.Errorf("auth: mark phone verified: %w", err)
	}
	return service.issueTokenResult(ctx, user.ID)
}

// ResendCode sends a fresh code for an open signup or login challenge, invalidating the
// previous one. It enforces the 30 second cooldown and 5 sends per phone per hour.
func (service *Service) ResendCode(ctx context.Context, challengeToken string) (*PendingResult, error) {
	user, purpose, err := service.loadChallengeUser(ctx, challengeToken, purposeSignup, purposeLogin)
	if err != nil {
		return nil, err
	}
	if purpose == purposeSignup && user.PhoneVerifiedAt != nil {
		return nil, ErrInvalidChallenge
	}
	if err := service.sendCode(ctx, user.ID, user.PhoneE164, purpose); err != nil {
		return nil, err
	}
	return service.pendingResult(user.ID, user.PhoneE164, purpose, false, resendCooldown), nil
}

// LoginWithChallenge checks credentials. Accounts with no verified phone (legacy and the
// demo account) get tokens directly; accounts with a verified phone get a challenge and a
// code. Unverified signups resume the signup challenge. Bad email and bad password return
// the same ErrInvalidCredentials.
func (service *Service) LoginWithChallenge(ctx context.Context, email, password string) (*LoginResult, error) {
	return service.LoginWithSendGate(ctx, email, password, nil)
}

// LoginWithSendGate is LoginWithChallenge with a gate consulted only when a code is about
// to be sent. A gate that returns false stops the send with ErrTooManyCodes; password-only
// logins never consult it.
func (service *Service) LoginWithSendGate(ctx context.Context, email, password string, allowSend func() bool) (*LoginResult, error) {
	record, err := repository.GetUserDetailsByEmail(ctx, email)
	if err != nil {
		return nil, err
	}
	if record == nil || record.PasswordHash == "" || !passwordMatchesHash(record.PasswordHash, password) {
		return nil, ErrInvalidCredentials
	}

	if service.isDemoEmail(record.Email) || record.PhoneE164 == "" {
		tokens, err := service.issueTokenResult(ctx, record.ID)
		if err != nil {
			return nil, err
		}
		return &LoginResult{Tokens: tokens}, nil
	}

	purpose := purposeLogin
	if record.PhoneVerifiedAt == nil {
		purpose = purposeSignup
	}
	if allowSend != nil && !allowSend() {
		return nil, ErrTooManyCodes
	}
	if err := service.sendCode(ctx, record.ID, record.PhoneE164, purpose); err != nil {
		// A recent code is still valid, so the caller can enter it; resend stays locked for a full cooldown at most.
		if !errors.Is(err, ErrResendTooSoon) {
			return nil, err
		}
	}
	return &LoginResult{Challenge: service.pendingResult(record.ID, record.PhoneE164, purpose, false, resendCooldown)}, nil
}

// unverifiedSignupMaxAge is how long a never-verified pending signup is kept.
const unverifiedSignupMaxAge = 24 * time.Hour

// PurgeUnverifiedSignups deletes pending signups older than 24 hours whose phone was
// never verified, freeing their email. It returns how many accounts were removed.
func (service *Service) PurgeUnverifiedSignups(ctx context.Context) (int64, error) {
	removed, err := repository.DeleteStaleUnverifiedSignups(ctx, unverifiedSignupMaxAge)
	if err != nil {
		return 0, fmt.Errorf("auth: purge unverified signups: %w", err)
	}
	return removed, nil
}

func (service *Service) isDemoEmail(email string) bool {
	return service.demoEmail != "" && strings.EqualFold(strings.TrimSpace(email), service.demoEmail)
}

// VerifyLoginChallenge confirms a login code and issues tokens. A code works once.
func (service *Service) VerifyLoginChallenge(ctx context.Context, challengeToken, code string) (*TokenResult, error) {
	user, purpose, err := service.loadChallengeUser(ctx, challengeToken, purposeLogin)
	if err != nil {
		return nil, err
	}
	if err := service.checkCode(ctx, user.ID, user.PhoneE164, purpose, code); err != nil {
		return nil, err
	}
	return service.issueTokenResult(ctx, user.ID)
}

func (service *Service) issueTokenResult(ctx context.Context, userID int) (*TokenResult, error) {
	accessToken, refreshToken, expiresIn, err := service.issueStoredRefreshPair(ctx, userID)
	if err != nil {
		return nil, err
	}
	return &TokenResult{AccessToken: accessToken, RefreshToken: refreshToken, ExpiresIn: expiresIn, UserID: userID}, nil
}

// StartAddPhone texts a code to a new number for an authenticated user who has no verified
// phone. The number is not stored on the account until VerifyAddPhone succeeds.
func (service *Service) StartAddPhone(ctx context.Context, userID int, rawPhone string) (*PendingResult, error) {
	user, err := repository.GetUserDetailsByID(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("auth: load user for add phone: %w", err)
	}
	if user == nil {
		return nil, ErrInvalidChallenge
	}
	if user.PhoneVerifiedAt != nil {
		return nil, ErrPhoneAlreadyVerified
	}
	normalized, err := phone.Normalize(rawPhone, defaultPhoneRegion)
	if err != nil {
		return nil, fmt.Errorf("auth: phone: %w", err)
	}
	if err := service.sendCode(ctx, userID, normalized.E164, purposeAddPhone); err != nil {
		return nil, err
	}
	pending := service.pendingResult(userID, normalized.E164, purposeAddPhone, normalized.VoIP, resendCooldown)
	pending.ChallengeToken = ""
	return pending, nil
}

// VerifyAddPhone checks the code sent by StartAddPhone for the same number and, on success,
// stores the number as the account's verified phone. A code works once.
func (service *Service) VerifyAddPhone(ctx context.Context, userID int, rawPhone, code string) error {
	user, err := repository.GetUserDetailsByID(ctx, userID)
	if err != nil {
		return fmt.Errorf("auth: load user for add phone: %w", err)
	}
	if user == nil {
		return ErrInvalidCode
	}
	if user.PhoneVerifiedAt != nil {
		return ErrPhoneAlreadyVerified
	}
	normalized, err := phone.Normalize(rawPhone, defaultPhoneRegion)
	if err != nil {
		return ErrInvalidCode
	}
	if err := service.checkCode(ctx, userID, normalized.E164, purposeAddPhone, code); err != nil {
		return err
	}
	if err := repository.SetVerifiedUserPhone(ctx, userID, normalized.E164, service.currentTime()); err != nil {
		return fmt.Errorf("auth: store verified phone: %w", err)
	}
	return nil
}
