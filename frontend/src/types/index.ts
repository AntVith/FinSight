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

/** Login and register bodies share credential fields */
export interface AuthCredentialsPayload {
  email: string
  password: string
}

export interface AuthRegisterPayload extends AuthCredentialsPayload {
  first_name?: string
  last_name?: string
}

/** POST /api/auth/register + /api/auth/login success shape */
export interface AuthTokenEnvelopeResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  user: AuthenticatedUserSnippet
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
