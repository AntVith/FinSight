package auth

import (
	"errors"
	"testing"
	"time"
)

func TestDeriveAgeBoundaries(t *testing.T) {
	now := time.Date(2026, 6, 15, 9, 30, 0, 0, time.UTC)
	cases := []struct {
		name string
		dob  string
		want int
	}{
		{"day before 18th birthday", "2008-06-16", 17},
		{"day of 18th birthday", "2008-06-15", 18},
		{"day after 18th birthday", "2008-06-14", 18},
		{"day before 25th birthday", "2001-06-16", 24},
		{"day of 25th birthday", "2001-06-15", 25},
		{"leap day birth before anniversary", "2008-02-29", 18},
		{"older adult", "1950-01-01", 76},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			dob, err := time.Parse(dateOfBirthLayout, testCase.dob)
			if err != nil {
				t.Fatalf("parse: %v", err)
			}
			if got := DeriveAge(dob, now); got != testCase.want {
				t.Fatalf("DeriveAge = %d, want %d", got, testCase.want)
			}
		})
	}
}

func TestAgeBracket(t *testing.T) {
	cases := map[int]string{
		17: "under-18", 18: "18-24", 24: "18-24", 25: "25-34", 34: "25-34", 35: "35-44",
		44: "35-44", 45: "45-54", 54: "45-54", 55: "55-64", 64: "55-64", 65: "65+", 90: "65+",
	}
	for age, want := range cases {
		if got := AgeBracket(age); got != want {
			t.Errorf("AgeBracket(%d) = %q, want %q", age, got, want)
		}
	}
}

func TestParseDateOfBirth(t *testing.T) {
	now := time.Date(2026, 6, 15, 23, 0, 0, 0, time.UTC)
	if _, err := ParseDateOfBirth("1990-04-02", now); err != nil {
		t.Fatalf("valid date rejected: %v", err)
	}
	if _, err := ParseDateOfBirth("2026-06-15", now); err != nil {
		t.Fatalf("today should parse: %v", err)
	}
	for _, bad := range []string{"", "04/02/1990", "2026-06-16", "not-a-date", "1990-13-40"} {
		if _, err := ParseDateOfBirth(bad, now); !errors.Is(err, ErrInvalidDateOfBirth) {
			t.Errorf("ParseDateOfBirth(%q) = %v, want ErrInvalidDateOfBirth", bad, err)
		}
	}
}

func TestAgeBracketAtTheTwentyFifthBirthday(t *testing.T) {
	now := time.Date(2026, 6, 15, 9, 30, 0, 0, time.UTC)
	cases := []struct {
		name        string
		dob         string
		wantAge     int
		wantBracket string
	}{
		{"day before the 25th birthday", "2001-06-16", 24, "18-24"},
		{"on the 25th birthday", "2001-06-15", 25, "25-34"},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			dob, err := time.Parse(dateOfBirthLayout, testCase.dob)
			if err != nil {
				t.Fatalf("parse: %v", err)
			}
			age := DeriveAge(dob, now)
			if age != testCase.wantAge || AgeBracket(age) != testCase.wantBracket {
				t.Fatalf("age %d bracket %q, want %d %q", age, AgeBracket(age), testCase.wantAge, testCase.wantBracket)
			}
		})
	}
}

func TestAgeBracketAcrossThe25thBirthday(t *testing.T) {
	now := time.Date(2026, 6, 15, 9, 30, 0, 0, time.UTC)
	dayBefore, _ := time.Parse(dateOfBirthLayout, "2001-06-16")
	dayOf, _ := time.Parse(dateOfBirthLayout, "2001-06-15")
	if got := AgeBracket(DeriveAge(dayBefore, now)); got != "18-24" {
		t.Fatalf("day before 25th birthday: bracket %q, want 18-24", got)
	}
	if got := AgeBracket(DeriveAge(dayOf, now)); got != "25-34" {
		t.Fatalf("25th birthday: bracket %q, want 25-34", got)
	}
}
