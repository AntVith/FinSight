import { describe, expect, it } from 'vitest'

import { makeTransaction } from '../test/fixtures'
import {
  deriveLatestTransactionCalendarDayLexical,
  deriveSpendingBucketsFromLedger,
} from './spendingFromTransactions'

describe('deriveSpendingBucketsFromLedger', () => {
  it.each([null, undefined])('returns an empty list for %s', (ledger) => {
    expect(deriveSpendingBucketsFromLedger(ledger)).toEqual([])
  })

  it('groups debits by category, sorted by total descending', () => {
    const buckets = deriveSpendingBucketsFromLedger([
      makeTransaction({ Amount: 10, CategoryPrimary: 'FOOD_AND_DRINK' }),
      makeTransaction({ Amount: 5, CategoryPrimary: 'FOOD_AND_DRINK' }),
      makeTransaction({ Amount: 40, CategoryPrimary: 'TRAVEL' }),
    ])
    expect(buckets).toEqual([
      { category: 'TRAVEL', total_amount: 40, count: 1 },
      { category: 'FOOD_AND_DRINK', total_amount: 15, count: 2 },
    ])
  })

  it('skips credits, income-like categories, and uncategorised rows', () => {
    const buckets = deriveSpendingBucketsFromLedger([
      makeTransaction({ Amount: -100, CategoryPrimary: 'TRAVEL' }),
      makeTransaction({ Amount: 100, CategoryPrimary: 'INCOME' }),
      makeTransaction({ Amount: 100, CategoryPrimary: 'TRANSFER_IN' }),
      makeTransaction({ Amount: 100, CategoryPrimary: '' }),
    ])
    expect(buckets).toEqual([])
  })
})

describe('deriveLatestTransactionCalendarDayLexical', () => {
  it.each([null, undefined, []])('returns null for %s', (ledger) => {
    expect(deriveLatestTransactionCalendarDayLexical(ledger)).toBeNull()
  })

  it('returns the latest valid day and ignores short dates', () => {
    expect(
      deriveLatestTransactionCalendarDayLexical([
        makeTransaction({ Date: '2025-01-05T00:00:00Z' }),
        makeTransaction({ Date: '2025-03-04' }),
        makeTransaction({ Date: '2025-02-01' }),
        makeTransaction({ Date: 'short' }),
      ])
    ).toBe('2025-03-04')
  })

  it('returns null when no row has a usable date', () => {
    expect(deriveLatestTransactionCalendarDayLexical([makeTransaction({ Date: 'bad' })])).toBeNull()
  })
})
