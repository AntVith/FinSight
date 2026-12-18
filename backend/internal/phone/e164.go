// Package phone normalizes and masks phone numbers for signup and 2FA.
package phone

import (
	"errors"
	"fmt"
	"strings"

	"github.com/nyaruka/phonenumbers"
)

// DefaultRegion is used when the caller supplies a national-format number.
const DefaultRegion = "US"

// ErrInvalid means the input is not a dialable number.
var ErrInvalid = errors.New("phone: invalid number")

// ErrUnsupportedRegion means the number is valid but outside the US/CA allowlist.
var ErrUnsupportedRegion = errors.New("phone: region not supported")

// ErrLandline means the number cannot receive SMS.
var ErrLandline = errors.New("phone: landline numbers cannot receive codes")

// allowedRegions is the launch allowlist; widen deliberately, SMS cost and abuse vary by country.
var allowedRegions = map[string]bool{"US": true, "CA": true}

// Result is a normalized number plus advisory flags.
type Result struct {
	E164 string
	// VoIP is true when the number is VoIP; it is allowed but the caller may warn.
	VoIP bool
}

// numberType is swappable so tests can cover line types the metadata rarely reports for US/CA.
var numberType = func(n *phonenumbers.PhoneNumber) phonenumbers.PhoneNumberType {
	return phonenumbers.GetNumberType(n)
}

// Normalize parses raw (any common format) into E.164. Landlines are rejected and VoIP is
// flagged. Unknown or mixed line types are allowed because type detection is unreliable,
// and US/CA metadata reports most numbers as fixed-or-mobile.
func Normalize(raw, defaultRegion string) (Result, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return Result{}, ErrInvalid
	}
	if defaultRegion == "" {
		defaultRegion = DefaultRegion
	}
	parsed, err := phonenumbers.Parse(trimmed, defaultRegion)
	if err != nil {
		return Result{}, ErrInvalid
	}
	if !phonenumbers.IsValidNumber(parsed) {
		return Result{}, ErrInvalid
	}
	if !allowedRegions[phonenumbers.GetRegionCodeForNumber(parsed)] {
		return Result{}, ErrUnsupportedRegion
	}
	switch numberType(parsed) {
	case phonenumbers.FIXED_LINE:
		return Result{}, ErrLandline
	case phonenumbers.VOIP:
		return Result{E164: phonenumbers.Format(parsed, phonenumbers.E164), VoIP: true}, nil
	}
	return Result{E164: phonenumbers.Format(parsed, phonenumbers.E164)}, nil
}

// Mask hides all but the last four digits, for example ***-***-1234.
func Mask(e164 string) string {
	digits := make([]byte, 0, len(e164))
	for i := 0; i < len(e164); i++ {
		if e164[i] >= '0' && e164[i] <= '9' {
			digits = append(digits, e164[i])
		}
	}
	if len(digits) < 4 {
		return "***-***-****"
	}
	return fmt.Sprintf("***-***-%s", digits[len(digits)-4:])
}
