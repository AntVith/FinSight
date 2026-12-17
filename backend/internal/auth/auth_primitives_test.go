package auth

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

// testSecret returns a fresh random signing secret so no fixed key is ever committed.
func testSecret(t *testing.T) []byte {
	t.Helper()
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		t.Fatalf("generate secret: %v", err)
	}
	return []byte(hex.EncodeToString(raw))
}

func TestAuthenticatedUserContextRoundTrip(t *testing.T) {
	ctx := WithAuthenticatedUser(context.Background(), 42)
	userID, ok := AuthenticatedUserID(ctx)
	if !ok || userID != 42 {
		t.Fatalf("expected user 42, got %d ok=%v", userID, ok)
	}
	if _, ok := AuthenticatedUserID(context.Background()); ok {
		t.Fatal("expected no user on a bare context")
	}
}

func TestPasswordHashAndMatch(t *testing.T) {
	hashed, err := hashPassword("a-long-enough-password", bcrypt.MinCost)
	if err != nil {
		t.Fatalf("hashPassword: %v", err)
	}
	if !passwordMatchesHash(string(hashed), "a-long-enough-password") {
		t.Fatal("expected matching password to verify")
	}
	if passwordMatchesHash(string(hashed), "another-password") {
		t.Fatal("expected wrong password to be rejected")
	}
	if passwordMatchesHash("not-a-bcrypt-hash", "a-long-enough-password") {
		t.Fatal("expected malformed hash to be rejected")
	}
}

func TestHashPasswordRejectsOverlongInput(t *testing.T) {
	if _, err := hashPassword(strings.Repeat("a", 100), bcrypt.MinCost); err == nil {
		t.Fatal("expected bcrypt to reject passwords over 72 bytes")
	}
}

func TestRefreshNonceIsUniqueAndHashIsStable(t *testing.T) {
	first, err := newRefreshNonce()
	if err != nil {
		t.Fatalf("newRefreshNonce: %v", err)
	}
	second, err := newRefreshNonce()
	if err != nil {
		t.Fatalf("newRefreshNonce: %v", err)
	}
	if first == second || first == "" {
		t.Fatal("expected distinct non-empty nonces")
	}
	digest := refreshNonceHashHex(first)
	if len(digest) != 32 {
		t.Fatalf("expected sha256 digest length 32, got %d", len(digest))
	}
	if string(digest) != string(refreshNonceHashHex(first)) {
		t.Fatal("expected deterministic digest")
	}
	if string(digest) == string(refreshNonceHashHex(second)) {
		t.Fatal("expected different digests for different nonces")
	}
}

func TestAccessJWTRoundTrip(t *testing.T) {
	secret := testSecret(t)
	token, err := mintAccessJWT(secret, 7, time.Minute)
	if err != nil {
		t.Fatalf("mintAccessJWT: %v", err)
	}
	userID, err := parseAccessJWT(secret, token)
	if err != nil || userID != 7 {
		t.Fatalf("expected user 7, got %d err=%v", userID, err)
	}
}

func TestParseAccessJWTRejectsBadTokens(t *testing.T) {
	secret := testSecret(t)
	signWith := func(method jwt.SigningMethod, key any, claims jwt.RegisteredClaims) string {
		signed, err := jwt.NewWithClaims(method, claims).SignedString(key)
		if err != nil {
			t.Fatalf("sign: %v", err)
		}
		return signed
	}
	valid := jwt.RegisteredClaims{
		Subject:   "5",
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Minute)),
	}

	expired := valid
	expired.ExpiresAt = jwt.NewNumericDate(time.Now().Add(-time.Minute))
	noSubject := valid
	noSubject.Subject = ""
	badSubject := valid
	badSubject.Subject = "not-a-number"

	cases := map[string]string{
		"garbage":       "not.a.jwt",
		"wrong secret":  signWith(jwt.SigningMethodHS256, testSecret(t), valid),
		"expired":       signWith(jwt.SigningMethodHS256, secret, expired),
		"wrong alg":     signWith(jwt.SigningMethodHS512, secret, valid),
		"alg none":      signWith(jwt.SigningMethodNone, jwt.UnsafeAllowNoneSignatureType, valid),
		"empty subject": signWith(jwt.SigningMethodHS256, secret, noSubject),
		"bad subject":   signWith(jwt.SigningMethodHS256, secret, badSubject),
	}
	for name, token := range cases {
		t.Run(name, func(t *testing.T) {
			if _, err := parseAccessJWT(secret, token); err == nil {
				t.Fatal("expected token to be rejected")
			}
		})
	}
}

func TestValidateNewPassword(t *testing.T) {
	if err := validateNewPassword("short"); err != ErrPasswordTooShort {
		t.Fatalf("expected ErrPasswordTooShort, got %v", err)
	}
	if err := validateNewPassword(strings.Repeat("x", minimumPasswordCharacters)); err != nil {
		t.Fatalf("expected boundary length to pass, got %v", err)
	}
}
