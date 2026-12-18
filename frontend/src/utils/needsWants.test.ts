import { describe, expect, it } from 'vitest'

import type { InsightTrends } from '../types'
import {
  NEEDS_WANTS_MAP,
  averageMonthlySplit,
  bucketForCategory,
  depositoryCash,
  runwayMonths,
} from './needsWants'

const BUDGETABLE = [
  'BANK_FEES', 'ENTERTAINMENT', 'FOOD_AND_DRINK', 'GENERAL_MERCHANDISE', 'GENERAL_SERVICES',
  'GOVERNMENT_AND_NON_PROFIT', 'HOME_IMPROVEMENT', 'MEDICAL', 'PERSONAL_CARE', 'RENT_AND_UTILITIES',
  'TRANSPORTATION', 'TRAVEL', 'OTHER',
]

describe('needsWants', () => {
  it('maps every budgetable category', () => {
    BUDGETABLE.forEach((category) => {
      expect(['needs', 'wants']).toContain(NEEDS_WANTS_MAP[category])
      expect(bucketForCategory(category)).toBe(NEEDS_WANTS_MAP[category])
    })
    expect(Object.keys(NEEDS_WANTS_MAP).sort()).toEqual([...BUDGETABLE].sort())
  })

  it('excludes non-spend categories and treats unknown ones as wants', () => {
    ;['INCOME', 'TRANSFER_IN', 'TRANSFER_OUT', 'LOAN_PAYMENTS'].forEach((category) => {
      expect(bucketForCategory(category)).toBeNull()
    })
    expect(bucketForCategory('SOMETHING_NEW')).toBe('wants')
  })

  it('averages the split across months', () => {
    const trends: InsightTrends = {
      months: [
        { month: '2026-10', total: 0, categories: [
          { category_primary: 'RENT_AND_UTILITIES', total: 1000 },
          { category_primary: 'TRAVEL', total: 200 },
          { category_primary: 'TRANSFER_OUT', total: 999 },
        ] },
        { month: '2026-11', total: 0, categories: [
          { category_primary: 'RENT_AND_UTILITIES', total: 1000 },
          { category_primary: 'ENTERTAINMENT', total: 400 },
        ] },
      ],
    }
    expect(averageMonthlySplit(trends)).toEqual({ needs: 1000, wants: 300, total: 1300, monthsCounted: 2 })
  })

  it('returns zeros for no data', () => {
    expect(averageMonthlySplit(null).total).toBe(0)
    expect(averageMonthlySplit({ months: [] }).monthsCounted).toBe(0)
  })

  it('computes runway and avoids dividing by zero', () => {
    expect(runwayMonths(6000, 2000)).toBe(3)
    expect(runwayMonths(6000, 0)).toBeNull()
    expect(runwayMonths(-50, 2000)).toBe(0)
  })

  it('sums only depository balances', () => {
    expect(
      depositoryCash([
        { type: 'depository', balance_current: 1500 },
        { type: 'depository', balance_current: null },
        { type: 'credit', balance_current: 400 },
        { type: 'investment', balance_current: 9000 },
      ]),
    ).toBe(1500)
  })
})
