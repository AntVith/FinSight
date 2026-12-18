import type { Account, BudgetLine, BudgetSummary, OverviewKpis, Transaction } from '../types'
import { toDayKey } from './netWorth'
import { isSpendOutflow } from './spendingFromTransactions'

export interface MonthProgress {
  dayOfMonth: number
  daysInMonth: number
  /** Share of the month that has elapsed, 0 to 1. */
  fraction: number
}

export const monthProgress = (now: Date): MonthProgress => {
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const dayOfMonth = now.getDate()
  return { dayOfMonth, daysInMonth, fraction: dayOfMonth / daysInMonth }
}

/** Month-end projection, linear in the days elapsed (the same rule the budgets use). */
export const projectMonthEnd = (spentSoFar: number, progress: MonthProgress): number =>
  (spentSoFar / progress.dayOfMonth) * progress.daysInMonth

const STATUS_ORDER: Record<BudgetLine['status'], number> = { over: 0, warning: 1, ok: 2 }

/** Over first, then warning, then ok; within a status the most used budget first. */
export const sortBudgetLines = (lines: BudgetLine[]): BudgetLine[] =>
  [...lines].sort(
    (first, second) =>
      STATUS_ORDER[first.status] - STATUS_ORDER[second.status] ||
      second.percent_used - first.percent_used ||
      first.category_primary.localeCompare(second.category_primary)
  )

export const computeOverviewKpis = (
  accounts: Account[],
  transactions: Transaction[],
  budgets: BudgetSummary | null,
  now: Date
): OverviewKpis => {
  let cash = 0
  let cashAccountCount = 0
  let creditOwed = 0
  let creditCardCount = 0
  for (const account of accounts) {
    if (account.type === 'depository') {
      cash += account.balance_available ?? account.balance_current ?? 0
      cashAccountCount += 1
    } else if (account.type === 'credit') {
      creditOwed += account.balance_current ?? 0
      creditCardCount += 1
    }
  }

  const progress = monthProgress(now)
  const monthPrefix = toDayKey(now).slice(0, 7)
  let spentThisMonth = 0
  for (const transaction of transactions) {
    if (!transaction.Pending && isSpendOutflow(transaction) && transaction.Date.slice(0, 7) === monthPrefix) {
      spentThisMonth += transaction.Amount
    }
  }

  const lines = budgets?.budgets ?? []
  const budgetedLimitTotal = lines.reduce((sum, line) => sum + line.monthly_limit, 0)
  const budgetedSpentTotal = lines.reduce((sum, line) => sum + line.spent, 0)

  return {
    cash,
    cashAccountCount,
    spentThisMonth,
    projectedMonthEnd: projectMonthEnd(spentThisMonth, progress),
    leftInBudgets: lines.length === 0 ? null : Math.max(0, budgetedLimitTotal - budgetedSpentTotal),
    budgetedLimitTotal,
    daysLeftInMonth: progress.daysInMonth - progress.dayOfMonth,
    overBudgetCount: lines.filter((line) => line.status === 'over').length,
    creditOwed,
    creditCardCount,
  }
}
