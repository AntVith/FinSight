package profile

import (
	"errors"
	"strings"
	"testing"
)

func str(value string) *string { return &value }
func flag(value bool) *bool    { return &value }

func TestValidateEnumTables(t *testing.T) {
	type field struct {
		name   string
		allow  []string
		update func(string) Update
	}
	fields := []field{
		{"employment_status", EmploymentStatuses, func(v string) Update { return Update{EmploymentStatus: str(v)} }},
		{"income_range", IncomeRanges, func(v string) Update { return Update{IncomeRange: str(v)} }},
		{"referral_source", ReferralSources, func(v string) Update { return Update{ReferralSource: str(v)} }},
		{"financial_goals", FinancialGoals, func(v string) Update { return Update{FinancialGoals: &[]string{v}} }},
	}
	for _, f := range fields {
		for _, good := range f.allow {
			if _, err := Validate(f.update(good), true, Answers{}); err != nil {
				t.Errorf("%s %q should be allowed: %v", f.name, good, err)
			}
		}
		for _, bad := range []string{"", "bogus", "EMPLOYED_FULL_TIME", " student", "student "} {
			if _, err := Validate(f.update(bad), true, Answers{}); !errors.Is(err, ErrInvalidValue) {
				t.Errorf("%s %q should be rejected, got %v", f.name, bad, err)
			}
		}
	}
}

func TestValidateGoalsLimits(t *testing.T) {
	tooMany := []string{"invest", "pay_off_debt", "save_for_home", "build_credit", "budget_better", "track_spending"}
	if _, err := Validate(Update{FinancialGoals: &tooMany}, true, Answers{}); !errors.Is(err, ErrInvalidValue) {
		t.Fatalf("six goals should fail: %v", err)
	}
	dup := []string{"invest", "invest"}
	if _, err := Validate(Update{FinancialGoals: &dup}, true, Answers{}); !errors.Is(err, ErrInvalidValue) {
		t.Fatalf("duplicate goals should fail: %v", err)
	}
	five := tooMany[:5]
	if _, err := Validate(Update{FinancialGoals: &five}, true, Answers{}); err != nil {
		t.Fatalf("five goals should pass: %v", err)
	}
	empty := []string{}
	result, err := Validate(Update{FinancialGoals: &empty}, true, Answers{FinancialGoals: []string{"invest"}})
	if err != nil || len(result.Answers.FinancialGoals) != 0 {
		t.Fatalf("empty list should clear goals: %+v %v", result, err)
	}
}

func TestValidateConsentGate(t *testing.T) {
	if _, err := Validate(Update{IncomeRange: str("under_25k")}, false, Answers{}); !errors.Is(err, ErrConsentRequired) {
		t.Fatalf("answers without consent must fail: %v", err)
	}
	if _, err := Validate(Update{IncomeRange: str("under_25k"), AgeConsentPersonalization: flag(false)}, true, Answers{}); !errors.Is(err, ErrConsentRequired) {
		t.Fatalf("answers with consent withdrawn in the same request must fail: %v", err)
	}
	result, err := Validate(Update{IncomeRange: str("under_25k"), AgeConsentPersonalization: flag(true)}, false, Answers{})
	if err != nil || !result.Consent || result.Answers.IncomeRange != "under_25k" {
		t.Fatalf("consent granted in the same request should pass: %+v %v", result, err)
	}
	result, err = Validate(Update{EmploymentStatus: str("student")}, true, Answers{IncomeRange: "under_25k"})
	if err != nil || result.Answers.IncomeRange != "under_25k" || result.Answers.EmploymentStatus != "student" {
		t.Fatalf("stored consent should allow a partial update: %+v %v", result, err)
	}
}

func TestValidateWithdrawingConsentClearsAnswers(t *testing.T) {
	stored := Answers{EmploymentStatus: "student", FinancialGoals: []string{"invest"}}
	result, err := Validate(Update{AgeConsentPersonalization: flag(false)}, true, stored)
	if err != nil || result.Consent || result.Answers.HasAny() {
		t.Fatalf("withdrawal should clear answers: %+v %v", result, err)
	}
}

func TestHasAny(t *testing.T) {
	if (Answers{}).HasAny() || !(Answers{ReferralSource: "search"}).HasAny() || !(Answers{FinancialGoals: []string{"invest"}}).HasAny() {
		t.Fatal("HasAny mismatch")
	}
}

func TestValidateIdentity(t *testing.T) {
	stored := Identity{FirstName: "Ada", LastName: "Tester", PhoneE164: "+12125550103"}
	merged, err := ValidateIdentity(IdentityUpdate{FirstName: str("  Grace "), Phone: str("(212) 555-0199"), MarketingConsent: flag(true)}, stored)
	if err != nil || merged.FirstName != "Grace" || merged.LastName != "Tester" || merged.PhoneE164 != "+12125550199" || !merged.MarketingConsent {
		t.Fatalf("merge: %+v %v", merged, err)
	}
	cleared, err := ValidateIdentity(IdentityUpdate{Phone: str("")}, stored)
	if err != nil || cleared.PhoneE164 != "" || cleared.FirstName != "Ada" {
		t.Fatalf("clear phone: %+v %v", cleared, err)
	}
	unchanged, err := ValidateIdentity(IdentityUpdate{}, stored)
	if err != nil || unchanged != stored {
		t.Fatalf("empty update: %+v %v", unchanged, err)
	}
	for _, update := range []IdentityUpdate{{FirstName: str(" ")}, {LastName: str("")}, {FirstName: str(strings.Repeat("a", MaxNameLength+1))}} {
		if _, err := ValidateIdentity(update, stored); !errors.Is(err, ErrInvalidName) {
			t.Fatalf("expected ErrInvalidName for %+v: %v", update, err)
		}
	}
	if _, err := ValidateIdentity(IdentityUpdate{Phone: str("12345")}, stored); !errors.Is(err, ErrInvalidPhone) {
		t.Fatalf("expected ErrInvalidPhone: %v", err)
	}
}
