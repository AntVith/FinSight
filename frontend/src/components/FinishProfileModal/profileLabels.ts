import type { EmploymentStatus, FinancialGoal, IncomeRange, ReferralSource } from '../../types'

export interface LabeledOption<Value extends string> {
  value: Value
  label: string
}

export const EMPLOYMENT_OPTIONS: LabeledOption<EmploymentStatus>[] = [
  { value: 'employed_full_time', label: 'Full-time employee' },
  { value: 'employed_part_time', label: 'Part-time employee' },
  { value: 'self_employed', label: 'Self-employed' },
  { value: 'student', label: 'Student' },
  { value: 'retired', label: 'Retired' },
  { value: 'unemployed', label: 'Not currently working' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
]

export const INCOME_OPTIONS: LabeledOption<IncomeRange>[] = [
  { value: 'under_25k', label: 'Under $25k' },
  { value: '25k_50k', label: '$25k to $50k' },
  { value: '50k_75k', label: '$50k to $75k' },
  { value: '75k_100k', label: '$75k to $100k' },
  { value: '100k_150k', label: '$100k to $150k' },
  { value: '150k_plus', label: '$150k or more' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
]

export const REFERRAL_OPTIONS: LabeledOption<ReferralSource>[] = [
  { value: 'search', label: 'Search engine' },
  { value: 'friend_or_family', label: 'Friend or family' },
  { value: 'social_media', label: 'Social media' },
  { value: 'news_or_blog', label: 'News or blog' },
  { value: 'app_store', label: 'App store' },
  { value: 'other', label: 'Other' },
]

export const GOAL_OPTIONS: LabeledOption<FinancialGoal>[] = [
  { value: 'save_emergency_fund', label: 'Build an emergency fund' },
  { value: 'pay_off_debt', label: 'Pay off debt' },
  { value: 'save_for_home', label: 'Save for a home' },
  { value: 'save_for_retirement', label: 'Save for retirement' },
  { value: 'invest', label: 'Invest' },
  { value: 'budget_better', label: 'Budget better' },
  { value: 'track_spending', label: 'Track my spending' },
  { value: 'build_credit', label: 'Build credit' },
]

export const MAX_FINANCIAL_GOALS = 5
