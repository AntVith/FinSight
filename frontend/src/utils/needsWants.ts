import type { InsightTrends } from '../types'
import { NON_SPEND_CATEGORIES } from './spendingFromTransactions'

export type SpendBucket = 'needs' | 'wants'

/**
 * Static needs/wants mapping for the 13 budgetable Plaid primary categories.
 * Intent: a rough, explainable split for the 50/30/20 comparison, not a judgment.
 * Mixed categories (food, general services) go where most spending usually falls;
 * OTHER is counted as wants so unclassified spending never inflates needs.
 */
export const NEEDS_WANTS_MAP: Record<string, SpendBucket> = {
  BANK_FEES: 'needs',
  ENTERTAINMENT: 'wants',
  FOOD_AND_DRINK: 'needs',
  GENERAL_MERCHANDISE: 'wants',
  GENERAL_SERVICES: 'wants',
  GOVERNMENT_AND_NON_PROFIT: 'needs',
  HOME_IMPROVEMENT: 'wants',
  MEDICAL: 'needs',
  PERSONAL_CARE: 'wants',
  RENT_AND_UTILITIES: 'needs',
  TRANSPORTATION: 'needs',
  TRAVEL: 'wants',
  OTHER: 'wants',
}

/** Needs or wants for a category, or null when it never counts as spending (income, transfers, loan payments). */
export const bucketForCategory = (category: string): SpendBucket | null => {
  if (NON_SPEND_CATEGORIES.includes(category)) return null
  return NEEDS_WANTS_MAP[category] ?? 'wants'
}

export interface MonthlySpendSplit {
  needs: number
  wants: number
  total: number
  monthsCounted: number
}

/** Average monthly needs and wants in dollars across the trend months; zeros when there is no data. */
export const averageMonthlySplit = (trends: InsightTrends | null): MonthlySpendSplit => {
  const months = trends?.months ?? []
  let needs = 0
  let wants = 0
  months.forEach((month) => {
    month.categories.forEach((category) => {
      const bucket = bucketForCategory(category.category_primary)
      if (bucket === 'needs') needs += category.total
      else if (bucket === 'wants') wants += category.total
    })
  })
  const monthsCounted = months.length
  if (monthsCounted === 0) return { needs: 0, wants: 0, total: 0, monthsCounted: 0 }
  const avgNeeds = needs / monthsCounted
  const avgWants = wants / monthsCounted
  return { needs: avgNeeds, wants: avgWants, total: avgNeeds + avgWants, monthsCounted }
}

/** Months of spending covered by cash on hand, or null when spending is zero (no meaningful runway). */
export const runwayMonths = (cashDollars: number, monthlySpendDollars: number): number | null => {
  if (!(monthlySpendDollars > 0) || !Number.isFinite(monthlySpendDollars)) return null
  return Math.max(0, cashDollars) / monthlySpendDollars
}

export interface CashAccount {
  type: string
  balance_current: number | null
}

/** Sums current balances of depository accounts, in dollars. */
export const depositoryCash = (accounts: CashAccount[]): number =>
  accounts.reduce(
    (sum, account) => (account.type === 'depository' ? sum + (account.balance_current ?? 0) : sum),
    0,
  )
