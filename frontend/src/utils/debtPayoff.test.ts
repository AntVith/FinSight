import { describe, expect, it } from 'vitest'

import { simulatePayoff } from './debtPayoff'
import type { DebtInput } from './debtPayoff'

const zeroRateDebts: DebtInput[] = [
  { name: 'Large', balanceCents: 100000, aprPercent: 0, minPaymentCents: 10000 },
  { name: 'Small', balanceCents: 50000, aprPercent: 0, minPaymentCents: 5000 },
]

const mixedDebts: DebtInput[] = [
  { name: 'High rate', balanceCents: 100000, aprPercent: 24, minPaymentCents: 2000 },
  { name: 'Low rate', balanceCents: 20000, aprPercent: 12, minPaymentCents: 1000 },
]

describe('simulatePayoff', () => {
  it('matches a hand-computed zero-rate snowball: small debt first, 8 months, no interest', () => {
    const plan = simulatePayoff(zeroRateDebts, 20000, 'snowball')!
    expect(plan.months).toHaveLength(8)
    expect(plan.totalInterestCents).toBe(0)
    expect(plan.payoffOrder).toEqual(['Small', 'Large'])
    expect(plan.months[0].balancesCents).toEqual([90000, 40000])
    expect(plan.months[4].balancesCents).toEqual([50000, 0])
  })

  it('matches hand-computed first-month balances for each order', () => {
    // Interest month 1: 2000 on the high-rate debt, 200 on the low-rate debt.
    const avalanche = simulatePayoff(mixedDebts, 5000, 'avalanche')!
    expect(avalanche.months[0].balancesCents).toEqual([98000, 19200])
    const snowball = simulatePayoff(mixedDebts, 5000, 'snowball')!
    expect(snowball.months[0].balancesCents).toEqual([100000, 17200])
  })

  it('costs no more interest under avalanche than snowball, and clears both debts', () => {
    const avalanche = simulatePayoff(mixedDebts, 5000, 'avalanche')!
    const snowball = simulatePayoff(mixedDebts, 5000, 'snowball')!
    expect(avalanche.payoffOrder).toEqual(['Low rate', 'High rate'])
    expect(snowball.payoffOrder).toEqual(['Low rate', 'High rate'])
    expect(avalanche.totalInterestCents).toBeLessThanOrEqual(snowball.totalInterestCents)
    expect(avalanche.months[avalanche.months.length - 1].balancesCents).toEqual([0, 0])
  })

  it('rolls a freed minimum into the next debt', () => {
    const plan = simulatePayoff(zeroRateDebts, 20000, 'avalanche')!
    // Equal rates tie-break to the smaller balance, so this matches the snowball fixture.
    expect(plan.months).toHaveLength(8)
  })

  it('rejects empty, zero, negative, and non-integer input', () => {
    expect(simulatePayoff([], 10000, 'avalanche')).toBeNull()
    expect(simulatePayoff(zeroRateDebts, 0, 'avalanche')).toBeNull()
    expect(simulatePayoff(zeroRateDebts, -100, 'snowball')).toBeNull()
    expect(simulatePayoff([{ ...zeroRateDebts[0], balanceCents: 0 }], 20000, 'snowball')).toBeNull()
    expect(simulatePayoff([{ ...zeroRateDebts[0], balanceCents: -5 }], 20000, 'snowball')).toBeNull()
    expect(simulatePayoff([{ ...zeroRateDebts[0], minPaymentCents: 0 }], 20000, 'snowball')).toBeNull()
    expect(simulatePayoff([{ ...zeroRateDebts[0], aprPercent: -1 }], 20000, 'snowball')).toBeNull()
    expect(simulatePayoff([{ ...zeroRateDebts[0], balanceCents: 10.5 }], 20000, 'snowball')).toBeNull()
  })

  it('rejects a budget below the combined minimums', () => {
    expect(simulatePayoff(zeroRateDebts, 14999, 'avalanche')).toBeNull()
  })

  it('returns null when interest outruns the payments', () => {
    const runaway: DebtInput[] = [{ name: 'Runaway', balanceCents: 1000000, aprPercent: 60, minPaymentCents: 1000 }]
    expect(simulatePayoff(runaway, 1000, 'avalanche')).toBeNull()
  })
})
