// Package phone normalizes and masks the optional, unverified phone number collected at signup.
package phone

import (
	"errors"
	"fmt"
	"strings"
)

// ErrInvalid means the input is not a US or Canadian (NANP) number.
var ErrInvalid = errors.New("phone: invalid number")

// nationalNumberDigits is the length of a NANP number without the +1 country code.
const nationalNumberDigits = 10

// Normalize turns a US or Canadian number in any common format into E.164 (+1XXXXXXXXXX).
// It accepts a leading +1 or 1, or exactly ten digits, with spaces, dashes, dots and
// parentheses as separators. The area code and exchange must start with 2 through 9.
// There is no carrier or line-type lookup: the number is stored unverified and never texted.
func Normalize(raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	hasPlus := strings.HasPrefix(trimmed, "+")
	digits := make([]byte, 0, len(trimmed))
	for index := 0; index < len(trimmed); index++ {
		character := trimmed[index]
		switch {
		case character >= '0' && character <= '9':
			digits = append(digits, character)
		case character == ' ', character == '-', character == '.', character == '(', character == ')':
		case character == '+' && index == 0:
		default:
			return "", ErrInvalid
		}
	}

	national := string(digits)
	switch {
	case len(national) == nationalNumberDigits && !hasPlus:
	case len(national) == nationalNumberDigits+1 && national[0] == '1':
		national = national[1:]
	default:
		return "", ErrInvalid
	}
	// national[0] is the area code's first digit and national[3] the exchange's first digit.
	if national[0] < '2' || national[3] < '2' {
		return "", ErrInvalid
	}
	return "+1" + national, nil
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
