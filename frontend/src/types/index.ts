export interface Transaction {
  ID: number
  ItemID: number
  UserID: number
  PlaidTransactionID: string
  Amount: number
  Date: string
  Name: string
  MerchantName: string
  CategoryPrimary: string
  CategoryDetailed: string
  Pending: boolean
  AccountID: number | null
}

export interface LinkedItem {
  id: number
  institution_name: string
  linked_at: string
}

export interface Account {
  id: number
  item_id: number
  institution_name: string
  name: string
  official_name: string
  type: string
  subtype: string
  mask: string
  balance_current: number | null
  balance_available: number | null
  iso_currency_code: string
}

export interface CategorySummary {
  category: string
  total_amount: number
  count: number
}

export interface Anomaly {
  transaction_id: string
  name: string
  amount: number
  reason: string
}

export interface Insight {
  ID: number
  UserID: number
  Summary: string
  TopCategories: CategorySummary[]
  Anomalies: Anomaly[]
  Recommendations: string[]
  CreatedAt: string
  UpdatedAt: string
}

export interface LinkTokenResponse {
  link_token: string
}

export interface SyncResponse {
  status: string
}

export interface InsightResponse {
  status?: string
  ID?: number
  UserID?: number
  Summary?: string
  TopCategories?: CategorySummary[]
  Anomalies?: Anomaly[]
  Recommendations?: string[]
  CreatedAt?: string
  UpdatedAt?: string
}

export interface AuthenticatedUserSnippet {
  id: number
  email: string
}

/** Login body */
export interface AuthCredentialsPayload {
  email: string
  password: string
}

/** POST /api/auth/register body; date_of_birth is YYYY-MM-DD and phone is US or Canadian. */
export interface AuthRegisterPayload extends AuthCredentialsPayload {
  first_name: string
  last_name: string
  phone: string
  date_of_birth: string
  terms_accepted: boolean
  age_consent_personalization?: boolean
  marketing_consent?: boolean
}

/** Token envelope from verify-phone, login/verify, and direct login for accounts without a phone. */
export interface AuthTokenEnvelopeResponse {
  status: 'authenticated'
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  user: AuthenticatedUserSnippet
}

export type ChallengePurpose = 'signup' | 'login'

/** Open SMS challenge returned by register, login, and resend-code. */
export interface ChallengeResponse {
  status: 'challenge_required'
  purpose: ChallengePurpose
  challenge_token: string
  factor_type: 'sms'
  masked_phone: string
  code_expires_in_seconds: number
  resend_available_in_seconds: number
  voip_warning: boolean
}

/** POST /api/auth/register: always a signup challenge, never tokens. */
export type RegisterResponse = ChallengeResponse

/** POST /api/auth/login: tokens or a challenge, discriminated by status. */
export type LoginResponse = AuthTokenEnvelopeResponse | ChallengeResponse

export interface VerifyCodePayload {
  challenge_token: string
  code: string
}

export interface ResendCodePayload {
  challenge_token: string
}

export type EmploymentStatus =
  | 'employed_full_time'
  | 'employed_part_time'
  | 'self_employed'
  | 'student'
  | 'retired'
  | 'unemployed'
  | 'other'
  | 'prefer_not_to_say'

export type IncomeRange =
  | 'under_25k'
  | '25k_50k'
  | '50k_75k'
  | '75k_100k'
  | '100k_150k'
  | '150k_plus'
  | 'prefer_not_to_say'

export type ReferralSource =
  | 'search'
  | 'friend_or_family'
  | 'social_media'
  | 'news_or_blog'
  | 'app_store'
  | 'other'

export type FinancialGoal =
  | 'save_emergency_fund'
  | 'pay_off_debt'
  | 'save_for_home'
  | 'save_for_retirement'
  | 'invest'
  | 'budget_better'
  | 'track_spending'
  | 'build_credit'

export type AgeBracket = '18-24' | '25-34' | '35-44' | '45-54' | '55-64' | '65+' | 'under-18'

/** GET /api/profile */
export interface ProfileResponse {
  first_name: string
  last_name: string
  email: string
  masked_phone: string | null
  phone_verified: boolean
  age: number | null
  age_bracket: AgeBracket | null
  age_consent_personalization: boolean
  marketing_consent: boolean
  employment_status: EmploymentStatus | null
  income_range: IncomeRange | null
  referral_source: ReferralSource | null
  financial_goals: FinancialGoal[]
  profile_prompt_skip_count: number
  profile_completed: boolean
  show_profile_prompt: boolean
}

/** PUT /api/profile body; every field is optional and omitted fields are left unchanged. */
export interface ProfileUpdateRequest {
  employment_status?: EmploymentStatus
  income_range?: IncomeRange
  referral_source?: ReferralSource
  financial_goals?: FinancialGoal[]
  age_consent_personalization?: boolean
  /** True when the user dismissed the finish-your-profile prompt without answering. */
  skipped?: boolean
}

/** POST /api/profile/phone body */
export interface StartAddPhonePayload {
  phone: string
}

/** POST /api/profile/phone response; the number is only saved once verified. */
export interface AddPhoneStartedResponse {
  masked_phone: string
  code_expires_in_seconds: number
  resend_available_in_seconds: number
  voip_warning: boolean
}

/** POST /api/profile/phone/verify body; phone must match the start call. */
export interface VerifyAddPhonePayload {
  phone: string
  code: string
}

/** POST /api/auth/refresh success shape */
export interface AuthRefreshEnvelopeResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
}

export interface AuthRefreshRequestPayload {
  refresh_token: string
}

export interface AuthLogoutRequestPayload {
  refresh_token: string
}

export type BudgetStatus = 'ok' | 'warning' | 'over'

export interface BudgetLine {
  category_primary: string
  monthly_limit: number
  spent: number
  remaining: number
  percent_used: number
  projected_spend: number
  status: BudgetStatus
}

export interface BudgetSummary {
  month: string
  unbudgeted_spent: number
  budgets: BudgetLine[]
}

export interface BudgetLimit {
  category_primary: string
  monthly_limit: number
}

export interface InsightHistoryItem {
  id: number
  period_start: string
  period_end: string
  summary: string
  created_at: string
}

export interface InsightTrendCategory {
  category_primary: string
  total: number
}

export interface InsightTrendMonth {
  month: string
  categories: InsightTrendCategory[]
  total: number
}

export interface InsightTrends {
  months: InsightTrendMonth[]
}

/** Illustrative account row shown in the landing hero visual; never fetched. */
export interface LandingSampleAccount {
  name: string
  balance: number
}

export type LandingAccountGroupId = 'cash' | 'investments' | 'credit' | 'loans'

/** A labeled group of sample accounts; liabilities are subtracted from net worth. */
export interface LandingAccountGroup {
  id: LandingAccountGroupId
  label: string
  kind: 'asset' | 'liability'
  accounts: LandingSampleAccount[]
}

export type LandingTourStepId = 'connect' | 'plan' | 'search' | 'grow' | 'understand'

export interface LandingTourStep {
  id: LandingTourStepId
  title: string
  description: string
}

export type LandingBudgetStatus = 'ok' | 'warn' | 'over'

/** One budget row in the landing product shot. */
export interface LandingShotBudget {
  label: string
  /** Printed amounts, for example "$412 / $600". Empty when a status chip carries the row. */
  amounts: string
  percent: number
  status: LandingBudgetStatus
  /** Text label for any row that is not simply on track. */
  chip?: string
}

/** Range choices for the derived net worth history. */
export type NetWorthRange = '3M' | '6M' | '1Y'

export interface NetWorthPoint {
  /** Local calendar day, YYYY-MM-DD. */
  date: string
  value: number
}

export interface NetWorthSummary {
  assets: number
  liabilities: number
  netWorth: number
}

export interface NetWorthSeries {
  range: NetWorthRange
  points: NetWorthPoint[]
  currentNetWorth: number
  /** Current minus the first point; null when fewer than two points exist. */
  delta: number | null
  /** False when the synced history is too short to draw a line. */
  hasEnoughHistory: boolean
}

export type CheckInBudgetStatus = 'over' | 'warning' | 'ok'

export interface CheckInParts {
  /** "Since Dec 11" or "Today". */
  label: string
  isFirstVisit: boolean
  /** Null when no clause could be built. */
  sentence: string | null
  /** Settled spending: since the baseline, or this month on a first visit. */
  spentAmount: number | null
  budgetStatus: CheckInBudgetStatus | null
  overCategories: string[]
  warningCategories: string[]
  /** Net worth change since the baseline; null when history is too short. */
  netWorthDelta: number | null
  netWorthCurrent: number | null
}

export interface OverBudgetAlertRow {
  category: string
  overBy: number
  limit: number
  text: string
}

export interface OverBudgetAlert {
  count: number
  sentence: string
  rows: OverBudgetAlertRow[]
  /** Rows beyond the display cap; the UI renders "and N more". */
  hiddenCount: number
}

export interface OverviewKpis {
  cash: number
  cashAccountCount: number
  /** Settled outflows dated in the current month. */
  spentThisMonth: number
  /** Linear month-end projection of `spentThisMonth`. */
  projectedMonthEnd: number
  /** Total budget limits minus total spent, floored at zero; null when there are no budgets. */
  leftInBudgets: number | null
  budgetedLimitTotal: number
  daysLeftInMonth: number
  overBudgetCount: number
  creditOwed: number
  creditCardCount: number
}

export interface SpendingMonthBar {
  monthKey: string
  /** Short month name, for example "Dec". */
  label: string
  /** Long month name, for the drill-in heading. */
  longLabel: string
  total: number
  isCurrent: boolean
  /** Month-end projection; null for past months. */
  projected: number | null
  categories: InsightTrendCategory[]
}
