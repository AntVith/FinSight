import { describe, expect, it } from 'vitest'

import type { BudgetLine, BudgetSummary, Transaction } from '../types'
import { buildCheckIn, buildOverBudgetAlert, type CheckInInput } from './checkIn'

const NOW = new Date(2026, 11, 18, 12, 0, 0)
const BASELINE = new Date(2026, 11, 11, 20, 0, 0)

let transactionCounter = 0
const makeTransaction = (
  amount: number,
  date: string,
  pending = false,
  category = 'FOOD_AND_DRINK'
): Transaction => {
  transactionCounter += 1
  return {
    ID: transactionCounter,
    ItemID: 1,
    UserID: 1,
    PlaidTransactionID: `fake-${transactionCounter}`,
    Amount: amount,
    Date: date,
    Name: 'Fake merchant',
    MerchantName: 'Fake merchant',
    CategoryPrimary: category,
    CategoryDetailed: 'FOOD_AND_DRINK_RESTAURANT',
    Pending: pending,
    AccountID: 1,
  }
}

const makeLine = (category: string, limit: number, spent: number, status: BudgetLine['status']): BudgetLine => ({
  category_primary: category,
  monthly_limit: limit,
  spent,
  remaining: limit - spent,
  percent_used: (spent / limit) * 100,
  projected_spend: spent,
  status,
})

const makeBudgets = (lines: BudgetLine[]): BudgetSummary => ({
  month: '2026-12',
  unbudgeted_spent: 0,
  budgets: lines,
})

const baseInput = (overrides: Partial<CheckInInput> = {}): CheckInInput => ({
  now: NOW,
  baseline: BASELINE,
  transactions: [
    makeTransaction(300.4, '2026-12-14'),
    makeTransaction(112, '2026-12-17'),
    makeTransaction(-50, '2026-12-15'),
    makeTransaction(900, '2026-12-16', true),
    makeTransaction(777, '2026-12-11'),
    makeTransaction(40, '2026-12-01'),
  ],
  budgets: null,
  netWorthDelta: null,
  netWorthCurrent: null,
  ...overrides,
})

describe('buildCheckIn, returning visit', () => {
  it('reports spending only, counting settled outflows after the baseline day', () => {
    const parts = buildCheckIn(baseInput())
    expect(parts.label).toBe('Since Dec 11')
    expect(parts.isFirstVisit).toBe(false)
    expect(parts.spentAmount).toBeCloseTo(412.4)
    expect(parts.sentence).toBe('You spent $412.')
  })

  it('excludes card payments, transfers, loan payments and income from spending', () => {
    const parts = buildCheckIn(
      baseInput({
        transactions: [
          makeTransaction(100, '2026-12-15'),
          makeTransaction(500, '2026-12-15', false, 'LOAN_PAYMENTS'),
          makeTransaction(250, '2026-12-15', false, 'TRANSFER_OUT'),
          makeTransaction(75, '2026-12-15', false, 'TRANSFER_IN'),
          makeTransaction(60, '2026-12-15', false, 'INCOME'),
        ],
      })
    )
    expect(parts.spentAmount).toBe(100)
  })

  it('does not count the baseline day itself, because dates carry no time', () => {
    const parts = buildCheckIn(
      baseInput({ transactions: [makeTransaction(80, '2026-12-11'), makeTransaction(20, '2026-12-12')] })
    )
    expect(parts.spentAmount).toBe(20)
  })

  it('says there is no new spending when it is zero', () => {
    const parts = buildCheckIn(baseInput({ transactions: [] }))
    expect(parts.sentence).toBe('You have no new spending.')
  })

  it('names a single over budget', () => {
    const budgets = makeBudgets([makeLine('ENTERTAINMENT', 100, 112, 'over')])
    const parts = buildCheckIn(baseInput({ budgets }))
    expect(parts.sentence).toBe('You spent $412 and Entertainment is over its limit.')
    expect(parts.budgetStatus).toBe('over')
    expect(parts.overCategories).toEqual(['Entertainment'])
  })

  it('counts several over budgets and lets over beat warning', () => {
    const budgets = makeBudgets([
      makeLine('ENTERTAINMENT', 100, 112, 'over'),
      makeLine('FOOD_AND_DRINK', 100, 130, 'over'),
      makeLine('TRAVEL', 100, 60, 'warning'),
    ])
    const parts = buildCheckIn(baseInput({ budgets, transactions: [] }))
    expect(parts.sentence).toBe('You have no new spending and 2 budgets are over.')
  })

  it('uses the warning clause when nothing is over', () => {
    const budgets = makeBudgets([
      makeLine('FOOD_AND_DRINK', 100, 80, 'warning'),
      makeLine('TRAVEL', 100, 10, 'ok'),
    ])
    const parts = buildCheckIn(baseInput({ budgets }))
    expect(parts.sentence).toBe('You spent $412 and food and drink is on pace to pass its limit.')
    expect(parts.budgetStatus).toBe('warning')
  })

  it('says budgets are on track when all are ok', () => {
    const budgets = makeBudgets([makeLine('TRAVEL', 100, 10, 'ok')])
    expect(buildCheckIn(baseInput({ budgets })).sentence).toBe(
      'You spent $412 and your budgets are on track.'
    )
  })

  it('drops the budgets clause with no budgets or a failed request', () => {
    expect(buildCheckIn(baseInput({ budgets: makeBudgets([]) })).budgetStatus).toBeNull()
    expect(buildCheckIn(baseInput({ budgets: null })).sentence).toBe('You spent $412.')
  })

  it('reports net worth up and down in whole dollars, and hides zero', () => {
    const budgets = makeBudgets([makeLine('FOOD_AND_DRINK', 100, 80, 'warning')])
    expect(buildCheckIn(baseInput({ budgets, netWorthDelta: 1240.4 })).sentence).toBe(
      'You spent $412, food and drink is on pace to pass its limit, and net worth is up $1,240.'
    )
    expect(buildCheckIn(baseInput({ netWorthDelta: -180 })).sentence).toBe(
      'You spent $412 and net worth is down $180.'
    )
    expect(buildCheckIn(baseInput({ netWorthDelta: 0.2 })).sentence).toBe('You spent $412.')
    expect(buildCheckIn(baseInput({ netWorthDelta: null })).netWorthDelta).toBeNull()
  })

  it('capitalizes the sentence when spending is unavailable', () => {
    const parts = buildCheckIn(baseInput({ transactions: null, netWorthDelta: 50 }))
    expect(parts.sentence).toBe('Net worth is up $50.')
    expect(parts.spentAmount).toBeNull()
  })

  it('returns a null sentence when no clause can be built', () => {
    expect(buildCheckIn(baseInput({ transactions: null })).sentence).toBeNull()
  })

  it('treats a future or invalid baseline as a first visit', () => {
    expect(buildCheckIn(baseInput({ baseline: new Date(2027, 0, 1) })).isFirstVisit).toBe(true)
    expect(buildCheckIn(baseInput({ baseline: new Date('nope') })).isFirstVisit).toBe(true)
  })
})

describe('buildCheckIn, first visit', () => {
  it('builds the "where you stand today" form with a Today label', () => {
    const budgets = makeBudgets([makeLine('ENTERTAINMENT', 100, 112, 'over')])
    const parts = buildCheckIn(
      baseInput({
        baseline: null,
        budgets,
        netWorthCurrent: 48210,
        transactions: [makeTransaction(2846, '2026-12-03'), makeTransaction(500, '2026-11-30')],
      })
    )
    expect(parts.label).toBe('Today')
    expect(parts.isFirstVisit).toBe(true)
    expect(parts.sentence).toBe(
      'Here is where you stand today: $2,846 spent this month, 1 budget is over, and net worth is $48,210.'
    )
  })

  it('uses plural over wording and hides a zero spend clause', () => {
    const budgets = makeBudgets([
      makeLine('ENTERTAINMENT', 100, 112, 'over'),
      makeLine('TRAVEL', 100, 112, 'over'),
    ])
    const parts = buildCheckIn(baseInput({ baseline: null, budgets, transactions: [] }))
    expect(parts.sentence).toBe('Here is where you stand today: 2 budgets are over.')
  })

  it('falls back to a bare greeting when only empty data is present, and null when nothing loaded', () => {
    expect(buildCheckIn(baseInput({ baseline: null, transactions: [] })).sentence).toBe(
      'Here is where you stand today.'
    )
    expect(buildCheckIn(baseInput({ baseline: null, transactions: null })).sentence).toBeNull()
  })

  it('formats negative net worth', () => {
    const parts = buildCheckIn(baseInput({ baseline: null, transactions: [], netWorthCurrent: -1200 }))
    expect(parts.sentence).toBe('Here is where you stand today: net worth is -$1,200.')
  })
})

describe('check-in copy', () => {
  it('never contains an em-dash', () => {
    const budgets = makeBudgets([makeLine('ENTERTAINMENT', 100, 112, 'over')])
    const sentences = [
      buildCheckIn(baseInput({ budgets, netWorthDelta: 10 })).sentence,
      buildCheckIn(baseInput({ baseline: null, budgets, netWorthCurrent: 5 })).sentence,
      buildOverBudgetAlert(budgets)?.sentence,
      buildOverBudgetAlert(makeBudgets([makeLine('A', 100, 120, 'over'), makeLine('B', 100, 130, 'over')]))?.sentence,
      buildCheckIn(baseInput({ baseline: null, transactions: [] })).sentence,
    ]
    for (const sentence of sentences) {
      expect(sentence).not.toContain('\u2014')
    }
  })
})

describe('buildOverBudgetAlert', () => {
  it('returns null for missing budgets, none over, or pace warnings only', () => {
    expect(buildOverBudgetAlert(null)).toBeNull()
    expect(buildOverBudgetAlert(makeBudgets([]))).toBeNull()
    expect(
      buildOverBudgetAlert(
        makeBudgets([makeLine('TRAVEL', 100, 90, 'warning'), makeLine('FOOD', 100, 10, 'ok')])
      )
    ).toBeNull()
  })

  it('shows cents for an overage under one dollar so a row never says "$0 over"', () => {
    const single = buildOverBudgetAlert(makeBudgets([makeLine('ENTERTAINMENT', 100, 100.3, 'over')]))
    expect(single?.sentence).toBe('Entertainment is $0.30 over its $100 budget.')
    expect(single?.rows[0].text).toBe('Entertainment, $0.30 over $100')
    const tiny = buildOverBudgetAlert(makeBudgets([makeLine('ENTERTAINMENT', 100, 100.001, 'over')]))
    expect(tiny?.rows[0].text).toBe('Entertainment, $0.01 over $100')
    const several = buildOverBudgetAlert(
      makeBudgets([makeLine('A', 100, 100.2, 'over'), makeLine('B', 100, 112, 'over')])
    )
    expect(several?.rows.map((row) => row.text)).toEqual(['B, $12 over $100', 'A, $0.20 over $100'])
    expect(several?.rows.every((row) => !row.text.includes('$0 over'))).toBe(true)
  })

  it('words a single over budget in whole dollars', () => {
    const alert = buildOverBudgetAlert(makeBudgets([makeLine('ENTERTAINMENT', 100, 112.2, 'over')]))
    expect(alert?.sentence).toBe('Entertainment is $12 over its $100 budget.')
    expect(alert?.count).toBe(1)
    expect(alert?.rows).toHaveLength(1)
    expect(alert?.hiddenCount).toBe(0)
  })

  it('summarizes several, sorted by overage largest first', () => {
    const alert = buildOverBudgetAlert(
      makeBudgets([
        makeLine('ENTERTAINMENT', 100, 112, 'over'),
        makeLine('FOOD_AND_DRINK', 200, 350, 'over'),
        makeLine('TRAVEL', 100, 130, 'over'),
        makeLine('RENT', 100, 50, 'ok'),
      ])
    )
    expect(alert?.sentence).toBe('3 budgets are over their limits.')
    expect(alert?.rows.map((row) => row.text)).toEqual([
      'Food And Drink, $150 over $200',
      'Travel, $30 over $100',
      'Entertainment, $12 over $100',
    ])
  })

  it('caps at five rows and reports the rest as hidden', () => {
    const lines = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name, index) =>
      makeLine(name, 100, 110 + index, 'over')
    )
    const alert = buildOverBudgetAlert(makeBudgets(lines))
    expect(alert?.count).toBe(7)
    expect(alert?.rows).toHaveLength(5)
    expect(alert?.hiddenCount).toBe(2)
    expect(alert?.rows[0].category).toBe('G')
  })
})
