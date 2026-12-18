package phone

import (
	"errors"
	"testing"

	"github.com/nyaruka/phonenumbers"
)

// libphonenumber rejects the 555 area code, so fixtures use a valid but unassigned-style
// New York number (212-555-01xx is the reserved fictional range).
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
		{"canada", "+1 416 555 0123", "+14165550123", nil},
		{"seven digits", "5550100", "", ErrInvalid},
		{"letters", "abc", "", ErrInvalid},
		{"empty", "", "", ErrInvalid},
		{"blank", "   ", "", ErrInvalid},
		{"sixteen digits", "1234567890123456", "", ErrInvalid},
		{"invalid area code", "+15555550100", "", ErrInvalid},
		{"uk not allowed", "+442071838750", "", ErrUnsupportedRegion},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := Normalize(tc.raw, "US")
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("err = %v, want %v", err, tc.wantErr)
			}
			if got.E164 != tc.want {
				t.Fatalf("E164 = %q, want %q", got.E164, tc.want)
			}
		})
	}
}

func TestNormalizeDefaultRegion(t *testing.T) {
	got, err := Normalize("212-555-0100", "")
	if err != nil || got.E164 != fakeUS {
		t.Fatalf("got %+v, %v", got, err)
	}
}

func TestNormalizeLineTypes(t *testing.T) {
	original := numberType
	defer func() { numberType = original }()

	tests := []struct {
		name     string
		lineType phonenumbers.PhoneNumberType
		wantErr  error
		wantVoIP bool
	}{
		{"landline rejected", phonenumbers.FIXED_LINE, ErrLandline, false},
		{"voip flagged", phonenumbers.VOIP, nil, true},
		{"mobile", phonenumbers.MOBILE, nil, false},
		{"fixed or mobile allowed", phonenumbers.FIXED_LINE_OR_MOBILE, nil, false},
		{"unknown allowed", phonenumbers.UNKNOWN, nil, false},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			numberType = func(*phonenumbers.PhoneNumber) phonenumbers.PhoneNumberType { return tc.lineType }
			got, err := Normalize(fakeUS, "US")
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("err = %v, want %v", err, tc.wantErr)
			}
			if got.VoIP != tc.wantVoIP {
				t.Fatalf("VoIP = %v, want %v", got.VoIP, tc.wantVoIP)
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
