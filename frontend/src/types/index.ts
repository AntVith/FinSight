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

/** POST /api/auth/register body; date_of_birth is YYYY-MM-DD. */
export interface AuthRegisterPayload extends AuthCredentialsPayload {
  first_name: string
  last_name: string
  /** E.164 such as +12125550100; omitted when the user leaves it blank. */
  phone?: string
  date_of_birth: string
  terms_accepted: boolean
  age_consent_personalization?: boolean
  marketing_consent?: boolean
}

/** POST /api/auth/register + /api/auth/login success shape */
export interface AuthTokenEnvelopeResponse {
  status?: 'authenticated'
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  user: AuthenticatedUserSnippet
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
  /** E.164 such as +12125550100, or null when none was given. */
  phone: string | null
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
  marketing_consent?: boolean
  first_name?: string
  last_name?: string
  /** US or Canadian number in any common format; an empty string clears it. */
  phone?: string
  /** True when the user dismissed the finish-your-profile prompt without answering. */
  skipped?: boolean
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

export type TrackId =
  | 'money_foundations'
  | 'taxes_and_programs'
  | 'paychecks_and_credit'
  | 'debt_and_student_loans'
  | 'goals_and_investing'

/** A learning stage. `order` is the fixed journey position (1 to 5) and never depends on the user. */
export interface Track {
  id: TrackId
  title: string
  summary: string
  /** One line shown on the stage tab: what the learner will cover. */
  learnLine: string
  order: number
}

/** `irs-confirmed` lessons render figures from facts; `evergreen` lessons carry no figures. */
export type LessonClaims = 'irs-confirmed' | 'evergreen'

/** Extra boundary note shown under a lesson: see the professional-help copy in content. */
export type ProfessionalNote = 'qualified_professional' | 'trust_rules_vary'

/** A dated figure. Lesson prose references facts by id and never hardcodes figures. */
export interface KeyFact {
  label: string
  value: string
  taxYear: number
  sourceUrl: string
}

export interface QuizQuestion {
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
}

export interface LessonSource {
  label: string
  url: string
}

export interface Lesson {
  id: string
  title: string
  track: TrackId
  /** Fixed XP awarded once on first completion. */
  xp: number
  /** Paragraphs. May contain `{{fact:<id>}}` tokens resolved from the facts module. */
  body: string[]
  factIds: string[]
  quiz: QuizQuestion[]
  sources: LessonSource[]
  claims: LessonClaims
  /** Required when claims is `irs-confirmed`; evergreen lessons omit it. */
  taxYear?: number
  /** ISO date (YYYY-MM-DD). */
  lastReviewed: string
  professionalNote?: ProfessionalNote
}

export type IncomeBand = 'under_2k' | '2k_4k' | '4k_6k' | '6k_9k' | '9k_plus'

export interface LearnProfile {
  monthly_income_band: IncomeBand | null
  has_children: boolean | null
  has_student_loans: boolean | null
}

export interface LearnCompletion {
  lesson_id: string
  completed_at: string
}

export interface LearnProgressResponse {
  completed: LearnCompletion[]
  profile: LearnProfile
}

/** Partial profile update: an omitted key is untouched and null clears that answer. */
export type LearnProfilePatch = Partial<LearnProfile>
