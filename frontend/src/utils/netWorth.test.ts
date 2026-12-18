import { describe, expect, it } from 'vitest'

import type { Account, Transaction } from '../types'
import {
  buildNetWorthSeries,
  computeNetWorth,
  netWorthDeltaSince,
  toDayKey,
} from './netWorth'

const NOW = new Date(2026, 11, 18, 12, 0, 0)

const makeAccount = (id: number, type: string, balance: number | null): Account => ({
  id,
  item_id: 1,
  institution_name: 'Fake Bank',
  name: `Account ${id}`,
  official_name: `Account ${id}`,
  type,
  subtype: '',
  mask: '0000',
  balance_current: balance,
  balance_available: balance,
  iso_currency_code: 'USD',
})

let transactionCounter = 0
const makeTransaction = (
  accountId: number | null,
  amount: number,
  date: string,
  pending = false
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
    CategoryPrimary: 'FOOD_AND_DRINK',
    CategoryDetailed: 'FOOD_AND_DRINK_RESTAURANT',
    Pending: pending,
    AccountID: accountId,
  }
}

describe('computeNetWorth', () => {
  it('adds depository and investment, subtracts credit and loan, ignores other', () => {
    const summary = computeNetWorth([
      makeAccount(1, 'depository', 1000),
      makeAccount(2, 'investment', 5000),
      makeAccount(3, 'credit', 300),
      makeAccount(4, 'loan', 2000),
      makeAccount(5, 'other', 99999),
    ])
    expect(summary).toEqual({ assets: 6000, liabilities: 2300, netWorth: 3700 })
  })

  it('treats a null balance as zero', () => {
    expect(computeNetWorth([makeAccount(1, 'depository', null)]).netWorth).toBe(0)
  })
})

describe('buildNetWorthSeries', () => {
  it('walks a depository balance backwards using outflows and inflows', () => {
    const accounts = [makeAccount(1, 'depository', 1000)]
    const transactions = [
      makeTransaction(1, 200, '2026-12-10'),
      makeTransaction(1, -500, '2026-11-20'),
      makeTransaction(1, 50, '2026-10-01'),
    ]
    const series = buildNetWorthSeries(accounts, transactions, '3M', NOW)
    const byDate = new Map(series.points.map((point) => [point.date, point.value]))
    expect(series.points[series.points.length - 1]).toEqual({ date: '2026-12-18', value: 1000 })
    // Dec 11: the $200 outflow on Dec 10 is behind us, so the balance was the same as today.
    expect(byDate.get('2026-12-11')).toBe(1000)
    // Dec 4 is before the $200 outflow: 1000 + 200.
    expect(byDate.get('2026-12-04')).toBe(1200)
    // Nov 20 inflow of $500 came after Nov 13: 1000 + 200 - 500 = 700.
    expect(byDate.get('2026-11-13')).toBe(700)
    expect(series.hasEnoughHistory).toBe(true)
    expect(series.delta).toBe(series.currentNetWorth - series.points[0].value)
  })

  it('moves a credit balance the opposite way (charges raise the debt)', () => {
    const accounts = [makeAccount(1, 'credit', 400)]
    const transactions = [
      makeTransaction(1, 150, '2026-12-10'),
      makeTransaction(1, -100, '2026-11-01'),
      makeTransaction(1, 20, '2026-09-20'),
    ]
    const series = buildNetWorthSeries(accounts, transactions, '3M', NOW)
    const byDate = new Map(series.points.map((point) => [point.date, point.value]))
    expect(series.currentNetWorth).toBe(-400)
    // Dec 4: owed 400 - 150 = 250.
    expect(byDate.get('2026-12-04')).toBe(-250)
    // Oct 30: owed 250 + 100 (payment on Nov 1 is after) = 350.
    expect(byDate.get('2026-10-30')).toBe(-350)
  })

  it('treats loans like credit and keeps investments flat', () => {
    const accounts = [
      makeAccount(1, 'loan', 1000),
      makeAccount(2, 'investment', 5000),
      makeAccount(3, 'depository', 100),
    ]
    const transactions = [
      makeTransaction(1, -200, '2026-12-10'),
      makeTransaction(2, 777, '2026-12-10'),
      makeTransaction(3, 0, '2026-09-20'),
    ]
    const series = buildNetWorthSeries(accounts, transactions, '3M', NOW)
    const byDate = new Map(series.points.map((point) => [point.date, point.value]))
    // Dec 4: loan owed 1000 + 200 = 1200; investment 5000; cash 100.
    expect(byDate.get('2026-12-04')).toBe(5000 + 100 - 1200)
    expect(series.currentNetWorth).toBe(5000 + 100 - 1000)
  })

  it('returns no points and no delta without transactions', () => {
    const series = buildNetWorthSeries([makeAccount(1, 'depository', 500)], [], '6M', NOW)
    expect(series.points).toEqual([])
    expect(series.delta).toBeNull()
    expect(series.hasEnoughHistory).toBe(false)
    expect(series.currentNetWorth).toBe(500)
  })

  it('skips null AccountID rows, unknown accounts, and pending rows', () => {
    const accounts = [makeAccount(1, 'depository', 1000)]
    const transactions = [
      makeTransaction(null, 900, '2026-12-10'),
      makeTransaction(99, 900, '2026-12-10'),
      makeTransaction(1, 900, '2026-12-10', true),
      makeTransaction(1, 100, '2026-09-25'),
    ]
    const series = buildNetWorthSeries(accounts, transactions, '3M', NOW)
    const byDate = new Map(series.points.map((point) => [point.date, point.value]))
    expect(byDate.get('2026-12-04')).toBe(1000)
  })

  it('drops points before the earliest transaction and flags short history', () => {
    const accounts = [makeAccount(1, 'depository', 1000)]
    const transactions = [makeTransaction(1, 100, '2026-12-05')]
    const series = buildNetWorthSeries(accounts, transactions, '1Y', NOW)
    expect(series.points.every((point) => point.date >= '2026-12-05')).toBe(true)
    expect(series.hasEnoughHistory).toBe(false)
  })

  it('ignores accounts of type other', () => {
    const accounts = [makeAccount(1, 'depository', 100), makeAccount(2, 'other', 9000)]
    const transactions = [makeTransaction(2, 500, '2026-12-10'), makeTransaction(1, 0, '2026-09-25')]
    const series = buildNetWorthSeries(accounts, transactions, '3M', NOW)
    expect(series.currentNetWorth).toBe(100)
    expect(series.points.every((point) => point.value === 100)).toBe(true)
  })

  it('uses weekly points for 3M and 6M, and monthly points for 1Y', () => {
    const accounts = [makeAccount(1, 'depository', 100)]
    const transactions = [makeTransaction(1, 1, '2024-01-01')]
    const threeMonths = buildNetWorthSeries(accounts, transactions, '3M', NOW)
    const sixMonths = buildNetWorthSeries(accounts, transactions, '6M', NOW)
    const oneYear = buildNetWorthSeries(accounts, transactions, '1Y', NOW)
    expect(threeMonths.points.length).toBe(14)
    expect(sixMonths.points.length).toBeGreaterThan(threeMonths.points.length)
    expect(oneYear.points.length).toBe(13)
    expect(oneYear.points[0].date).toBe('2025-12-18')
    expect(oneYear.points[1].date).toBe('2026-01-18')
  })
})

describe('transfers and card payments in net worth', () => {
  it('keeps transfers and loan payments in the walk-back because they move balances', () => {
    const accounts = [makeAccount(1, 'depository', 700), makeAccount(2, 'credit', 100)]
    const payment: Transaction = { ...makeTransaction(1, 300, '2026-12-15'), CategoryPrimary: 'LOAN_PAYMENTS' }
    const cardSide: Transaction = { ...makeTransaction(2, -300, '2026-12-15'), CategoryPrimary: 'TRANSFER_IN' }
    const earlier = makeTransaction(1, 1, '2026-10-01')
    const series = buildNetWorthSeries(accounts, [payment, cardSide, earlier], '3M', NOW)
    // Before the payment: cash 1000, owed 400, so 600. After: cash 700, owed 100, so 600.
    expect(series.points[0].value).toBe(600)
    expect(series.currentNetWorth).toBe(600)
  })
})

describe('netWorthDeltaSince', () => {
  const accounts = [makeAccount(1, 'depository', 1000)]
  const transactions = [
    makeTransaction(1, 300, '2026-12-14'),
    makeTransaction(1, -100, '2026-12-16'),
    makeTransaction(1, 5, '2026-11-01'),
  ]

  it('reports current minus the end of the baseline day', () => {
    // Since Dec 11: 300 out and 100 in after that day, so the balance was 1000 + 300 - 100 = 1200.
    expect(netWorthDeltaSince(accounts, transactions, new Date(2026, 11, 11, 20), NOW)).toBe(-200)
  })

  it('treats the baseline day as already reflected in the balance', () => {
    const sameDay = [makeTransaction(1, 400, '2026-12-11'), makeTransaction(1, 5, '2026-11-01')]
    expect(netWorthDeltaSince(accounts, sameDay, new Date(2026, 11, 11, 8), NOW)).toBe(0)
  })

  it('returns zero for a baseline today', () => {
    expect(netWorthDeltaSince(accounts, transactions, NOW, NOW)).toBe(0)
  })

  it('returns null when history does not reach the baseline or does not exist', () => {
    expect(netWorthDeltaSince(accounts, transactions, new Date(2026, 9, 1), NOW)).toBeNull()
    expect(netWorthDeltaSince(accounts, [], new Date(2026, 11, 11), NOW)).toBeNull()
  })
})

describe('toDayKey', () => {
  it('pads month and day', () => {
    expect(toDayKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})
