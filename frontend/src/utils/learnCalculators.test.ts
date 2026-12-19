import { describe, expect, it } from 'vitest'
import {
  bandMidpointCents,
  budgetSplit,
  budgetSplitForBand,
  compoundGrowth,
  emergencyFundTargetCents,
} from './learnCalculators'

describe('bandMidpointCents', () => {
  it('returns increasing midpoints per band', () => {
    expect(bandMidpointCents('under_2k')).toBe(150_000)
    expect(bandMidpointCents('2k_4k')).toBe(300_000)
    expect(bandMidpointCents('4k_6k')).toBe(500_000)
    expect(bandMidpointCents('6k_9k')).toBe(750_000)
    expect(bandMidpointCents('9k_plus')).toBe(1_000_000)
  })
})

describe('compoundGrowth', () => {
  it('defaults to 25 dollars a month and is linear at 0 percent', () => {
    const points = compoundGrowth(2, 0)
    expect(points?.map((point) => point.balanceCents)).toEqual([0, 30_000, 60_000])
  })

  it('grows faster with a positive rate', () => {
    const flat = compoundGrowth(10, 0)
    const grown = compoundGrowth(10, 7)
    expect(grown?.[10].balanceCents).toBeGreaterThan(flat?.[10].balanceCents ?? 0)
  })

  it('rejects zero or negative input', () => {
    expect(compoundGrowth(0, 5)).toBeNull()
    expect(compoundGrowth(-1, 5)).toBeNull()
    expect(compoundGrowth(5, 5, 0)).toBeNull()
    expect(compoundGrowth(5, 5, -100)).toBeNull()
    expect(compoundGrowth(5, -1)).toBeNull()
    expect(compoundGrowth(5, 5, 2500, -1)).toBeNull()
  })
})

describe('emergencyFundTargetCents', () => {
  it('multiplies essentials by months, default 3', () => {
    expect(emergencyFundTargetCents(200_000)).toBe(600_000)
    expect(emergencyFundTargetCents(200_000, 6)).toBe(1_200_000)
  })

  it('rejects zero or negative input', () => {
    expect(emergencyFundTargetCents(0)).toBeNull()
    expect(emergencyFundTargetCents(-5)).toBeNull()
    expect(emergencyFundTargetCents(1000, 0)).toBeNull()
  })
})

describe('budgetSplit', () => {
  it('splits 50/30/20', () => {
    expect(budgetSplit(100_000)).toEqual({ needsCents: 50_000, wantsCents: 30_000, savingsCents: 20_000 })
  })

  it('keeps the parts summing to the total', () => {
    const split = budgetSplit(100_001)
    expect(split && split.needsCents + split.wantsCents + split.savingsCents).toBe(100_001)
  })

  it('rejects zero or negative input', () => {
    expect(budgetSplit(0)).toBeNull()
    expect(budgetSplit(-1)).toBeNull()
  })

  it('works from a band', () => {
    expect(budgetSplitForBand('4k_6k')).toEqual({
      needsCents: 250_000,
      wantsCents: 150_000,
      savingsCents: 100_000,
    })
  })
})
