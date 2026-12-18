import { describe, expect, it } from 'vitest'

import type { BudgetLine, BudgetSummary } from '../types'
import { makeAccount, makeTransaction } from '../test/fixtures'
import { computeOverviewKpis, monthProgress, projectMonthEnd, sortBudgetLines } from './overviewMetrics'

const line = (overrides: Partial<BudgetLine>): BudgetLine => ({
  category_primary: 'FOOD_AND_DRINK',
  monthly_limit: 100,
  spent: 50,
  remaining: 50,
  percent_used: 50,
  projected_spend: 80,
  status: 'ok',
  ...overrides,
})

describe('monthProgress and projection', () => {
  it('projects linearly from the elapsed days', () => {
    const progress = monthProgress(new Date(2026, 5, 15))
    expect(progress).toMatchObject({ dayOfMonth: 15, daysInMonth: 30 })
    expect(projectMonthEnd(300, progress)).toBe(600)
  })
})

describe('sortBudgetLines', () => {
  it('orders over, warning, ok, then by percent used', () => {
    const sorted = sortBudgetLines([
      line({ category_primary: 'A_OK_LOW', percent_used: 10 }),
      line({ category_primary: 'B_WARN', status: 'warning', percent_used: 70 }),
      line({ category_primary: 'C_OK_HIGH', percent_used: 60 }),
      line({ category_primary: 'D_OVER', status: 'over', percent_used: 120 }),
    ])
    expect(sorted.map((entry) => entry.category_primary)).toEqual(['D_OVER', 'B_WARN', 'C_OK_HIGH', 'A_OK_LOW'])
  })
})

describe('computeOverviewKpis', () => {
  const now = new Date(2026, 5, 15)
  const accounts = [
    makeAccount({ id: 1, type: 'depository', balance_available: 900, balance_current: 1000 }),
    makeAccount({ id: 2, type: 'depository', balance_available: null, balance_current: 50 }),
    makeAccount({ id: 3, type: 'credit', balance_current: 300 }),
    makeAccount({ id: 4, type: 'investment', balance_current: 9999 }),
  ]
  const transactions = [
    makeTransaction({ ID: 1, Amount: 200, Date: '2026-06-02' }),
    makeTransaction({ ID: 2, Amount: 100, Date: '2026-06-10' }),
    makeTransaction({ ID: 3, Amount: 40, Date: '2026-06-11', Pending: true }),
    makeTransaction({ ID: 4, Amount: -900, Date: '2026-06-01' }),
    makeTransaction({ ID: 5, Amount: 70, Date: '2026-05-30' }),
  ]
  const budgets: BudgetSummary = {
    month: '2026-06',
    unbudgeted_spent: 0,
    budgets: [line({ monthly_limit: 400, spent: 100 }), line({ category_primary: 'X', monthly_limit: 100, spent: 112, status: 'over' })],
  }

  it('sums cash, credit, settled month spending and budgets', () => {
    expect(computeOverviewKpis(accounts, transactions, budgets, now)).toEqual({
      cash: 950,
      cashAccountCount: 2,
      spentThisMonth: 300,
      projectedMonthEnd: 600,
      leftInBudgets: 288,
      budgetedLimitTotal: 500,
      daysLeftInMonth: 15,
      overBudgetCount: 1,
      creditOwed: 300,
      creditCardCount: 1,
    })
  })

  it('floors left in budgets at zero and reports null without budgets', () => {
    const blown: BudgetSummary = { ...budgets, budgets: [line({ monthly_limit: 10, spent: 50, status: 'over' })] }
    expect(computeOverviewKpis(accounts, transactions, blown, now).leftInBudgets).toBe(0)
    expect(computeOverviewKpis(accounts, transactions, null, now).leftInBudgets).toBeNull()
  })
})

describe('spent this month rule', () => {
  it('excludes card payments, transfers and loan payments', () => {
    const now = new Date(2026, 5, 15)
    const rows = [
      makeTransaction({ ID: 1, Amount: 100, Date: '2026-06-03' }),
      makeTransaction({ ID: 2, Amount: 400, Date: '2026-06-04', CategoryPrimary: 'LOAN_PAYMENTS' }),
      makeTransaction({ ID: 3, Amount: 250, Date: '2026-06-05', CategoryPrimary: 'TRANSFER_OUT' }),
    ]
    expect(computeOverviewKpis([], rows, null, now).spentThisMonth).toBe(100)
  })
})
