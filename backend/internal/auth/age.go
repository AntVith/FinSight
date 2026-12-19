package auth

import (
	"errors"
	"time"
)

// MinimumSignupAge is the youngest age allowed to register.
const MinimumSignupAge = 18

// dateOfBirthLayout is the wire format for dates of birth.
const dateOfBirthLayout = "2006-01-02"

// ErrInvalidDateOfBirth means the date is unparseable or in the future.
var ErrInvalidDateOfBirth = errors.New("invalid date of birth")

// ErrUnderage means the date of birth is under the minimum signup age.
var ErrUnderage = errors.New("must be at least 18 years old")

// ParseDateOfBirth parses a YYYY-MM-DD date and rejects dates after now.
func ParseDateOfBirth(raw string, now time.Time) (time.Time, error) {
	parsed, err := time.Parse(dateOfBirthLayout, raw)
	if err != nil {
		return time.Time{}, ErrInvalidDateOfBirth
	}
	if parsed.After(calendarDate(now)) {
		return time.Time{}, ErrInvalidDateOfBirth
	}
	return parsed, nil
}

// calendarDate drops the clock part, keeping the UTC calendar day.
func calendarDate(moment time.Time) time.Time {
	year, month, day := moment.UTC().Date()
	return time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
}

// DeriveAge returns whole years between dateOfBirth and now, comparing calendar days so
// the 18th birthday counts on the day itself. Age is derived at read time, never stored.
func DeriveAge(dateOfBirth time.Time, now time.Time) int {
	birthYear, birthMonth, birthDay := dateOfBirth.Date()
	nowYear, nowMonth, nowDay := now.UTC().Date()
	age := nowYear - birthYear
	if nowMonth < birthMonth || (nowMonth == birthMonth && nowDay < birthDay) {
		age--
	}
	return age
}

// AgeBracket maps an age to a coarse demographic bucket for read-time reporting.
func AgeBracket(age int) string {
	switch {
	case age < MinimumSignupAge:
		return "under-18"
	case age <= 24:
		return "18-24"
	case age <= 34:
		return "25-34"
	case age <= 44:
		return "35-44"
	case age <= 54:
		return "45-54"
	case age <= 64:
		return "55-64"
	default:
		return "65+"
	}
}
