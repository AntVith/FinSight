package phone

import (
	"errors"
	"testing"
)

// 212-555-01xx is the reserved fictional range, so fixtures never match a real subscriber.
const fakeUS = "+12125550100"

func TestNormalize(t *testing.T) {
	tests := []struct {
		name    string
		raw     string
		want    string
		wantErr error
	}{
		{"e164", "+12125550100", fakeUS, nil},
		{"spaced", "+1 212 555 0100", fakeUS, nil},
		{"dashed", "212-555-0100", fakeUS, nil},
		{"parens", "(212) 555-0100", fakeUS, nil},
		{"dotted", "212.555.0100", fakeUS, nil},
		{"ten digits", "2125550100", fakeUS, nil},
		{"leading one without plus", "1 212 555 0100", fakeUS, nil},
		{"surrounding whitespace", "  212-555-0100  ", fakeUS, nil},
		{"canada", "+1 416 555 0123", "+14165550123", nil},
		{"lowest valid leading digits", "+12022025555", "+12022025555", nil},
		{"seven digits", "5550100", "", ErrInvalid},
		{"nine digits", "212555010", "", ErrInvalid},
		{"eleven digits not starting with one", "22125550100", "", ErrInvalid},
		{"twelve digits", "+121255501000", "", ErrInvalid},
		{"letters", "abc", "", ErrInvalid},
		{"letters inside", "212-555-01OO", "", ErrInvalid},
		{"empty", "", "", ErrInvalid},
		{"blank", "   ", "", ErrInvalid},
		{"area code starts with zero", "+10125550100", "", ErrInvalid},
		{"area code starts with one", "+11125550100", "", ErrInvalid},
		{"exchange starts with zero", "+12120550100", "", ErrInvalid},
		{"exchange starts with one", "+12121550100", "", ErrInvalid},
		{"ten digits with plus and no country code", "+2125550100", "", ErrInvalid},
		{"uk number", "+442071838750", "", ErrInvalid},
		{"plus in the middle", "212+555-0100", "", ErrInvalid},
		{"extension text", "212-555-0100 x12", "", ErrInvalid},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := Normalize(tc.raw)
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("err = %v, want %v", err, tc.wantErr)
			}
			if got != tc.want {
				t.Fatalf("E164 = %q, want %q", got, tc.want)
			}
		})
	}
}

func TestMask(t *testing.T) {
	tests := []struct{ in, want string }{
		{"+12125550100", "***-***-0100"},
		{"+14165551234", "***-***-1234"},
		{"12", "***-***-****"},
		{"", "***-***-****"},
	}
	for _, tc := range tests {
		if got := Mask(tc.in); got != tc.want {
			t.Errorf("Mask(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}
