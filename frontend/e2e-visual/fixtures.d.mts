import type {
  Account,
  AuthTokenEnvelopeResponse,
  BudgetSummary,
  Insight,
  InsightHistoryItem,
  InsightTrends,
  LearnProgressResponse,
  LinkedItem,
  Transaction,
} from '../src/types'

export interface ScenarioData {
  accounts: Account[]
  items: LinkedItem[]
  transactions: Transaction[]
  budgets: BudgetSummary
  insight: Partial<Insight> & { status?: string }
  insightHistory: InsightHistoryItem[]
  insightTrends: InsightTrends
  delayMs: number | Record<string, number>
  errors: Record<string, number>
  rateLimitSync: boolean
  learn: LearnProgressResponse
}

export interface ApiResult {
  status: number
  body: unknown
  delayMs: number
}

export const buildAccounts: () => Account[]
export const buildItems: () => LinkedItem[]
export const buildTransactionLedger: (nowIso?: string) => Transaction[]
export const buildBudgetSummary: (month?: string, limits?: Record<string, number>) => BudgetSummary
export const buildInsight: (overrides?: Partial<Insight>) => Insight
export const buildInsightHistory: () => InsightHistoryItem[]
export const buildInsightTrends: () => InsightTrends
export const buildLearnProgress: (completedIds?: string[], profile?: Partial<LearnProgressResponse['profile']>) => LearnProgressResponse
export const buildAuthEnvelope: () => AuthTokenEnvelopeResponse
export const buildScenarioData: (overrides?: Partial<ScenarioData> & { empty?: boolean }) => ScenarioData
export const resolveApiCall: (
  data: ScenarioData,
  method: string,
  pathname: string,
  query?: URLSearchParams
) => ApiResult | null
