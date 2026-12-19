// Package profile holds the allowed values and validation for the optional
// post-signup profile answers. Values are proposed and pending human approval.
package profile

// Allowed values for each optional profile field. The API contract in openapi.yaml mirrors these.
var (
	EmploymentStatuses = []string{
		"employed_full_time", "employed_part_time", "self_employed", "student",
		"retired", "unemployed", "other", "prefer_not_to_say",
	}
	IncomeRanges = []string{
		"under_25k", "25k_50k", "50k_75k", "75k_100k", "100k_150k", "150k_plus", "prefer_not_to_say",
	}
	ReferralSources = []string{
		"search", "friend_or_family", "social_media", "news_or_blog", "app_store", "other",
	}
	FinancialGoals = []string{
		"save_emergency_fund", "pay_off_debt", "save_for_home", "save_for_retirement",
		"invest", "budget_better", "track_spending", "build_credit",
	}
)

// MaxFinancialGoals is the most goals one user may pick.
const MaxFinancialGoals = 5

// MaxProfilePromptSkips is how many times the finish-your-profile modal may be dismissed
// before it stops being offered.
const MaxProfilePromptSkips = 2

func contains(allowed []string, value string) bool {
	for _, candidate := range allowed {
		if candidate == value {
			return true
		}
	}
	return false
}
