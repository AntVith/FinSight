import type { IncomeBand } from '../types'

export const DEFAULT_MONTHLY_CONTRIBUTION_CENTS = 2500

/**
 * Representative monthly income per band, in cents. Closed bands use their
 * midpoint. The open-ended bands are anchored: under_2k uses $1,500 and
 * 9k_plus uses $10,000, so results stay conservative rather than guessed high.
 */
const BAND_MIDPOINT_CENTS: Record<IncomeBand, number> = {
  under_2k: 150_000,
  '2k_4k': 300_000,
  '4k_6k': 500_000,
  '6k_9k': 750_000,
  '9k_plus': 1_000_000,
}

/** Returns the representative monthly income for a band, in cents. */
export const bandMidpointCents = (band: IncomeBand): number => BAND_MIDPOINT_CENTS[band]

export interface CompoundGrowthPoint {
  year: number
  balanceCents: number
}

/**
 * Projects a balance with monthly contributions and monthly compounding.
 * Returns one point per year, starting at year 0. Returns null on invalid input.
 */
export const compoundGrowth = (
  years: number,
  annualRatePercent: number,
  monthlyContributionCents: number = DEFAULT_MONTHLY_CONTRIBUTION_CENTS,
  startingBalanceCents = 0,
): CompoundGrowthPoint[] | null => {
  if (!Number.isInteger(years) || years <= 0) return null
  if (!(monthlyContributionCents > 0)) return null
  if (!Number.isFinite(annualRatePercent) || annualRatePercent < 0) return null
  if (!Number.isFinite(startingBalanceCents) || startingBalanceCents < 0) return null

  const monthlyRate = annualRatePercent / 100 / 12
  const points: CompoundGrowthPoint[] = [{ year: 0, balanceCents: Math.round(startingBalanceCents) }]
  let balance = startingBalanceCents
  for (let year = 1; year <= years; year += 1) {
    for (let month = 0; month < 12; month += 1) {
      balance = balance * (1 + monthlyRate) + monthlyContributionCents
    }
    points.push({ year, balanceCents: Math.round(balance) })
  }
  return points
}

/** Emergency fund target for a number of months of essential spending, or null on invalid input. */
export const emergencyFundTargetCents = (
  monthlyEssentialsCents: number,
  months = 3,
): number | null => {
  if (!(monthlyEssentialsCents > 0) || !Number.isFinite(monthlyEssentialsCents)) return null
  if (!(months > 0) || !Number.isFinite(months)) return null
  return Math.round(monthlyEssentialsCents * months)
}

export interface BudgetSplit {
  needsCents: number
  wantsCents: number
  savingsCents: number
}

/** Splits monthly income 50/30/20; savings absorbs rounding so parts sum to the total. */
export const budgetSplit = (monthlyIncomeCents: number): BudgetSplit | null => {
  if (!(monthlyIncomeCents > 0) || !Number.isFinite(monthlyIncomeCents)) return null
  const total = Math.round(monthlyIncomeCents)
  const needsCents = Math.round(total * 0.5)
  const wantsCents = Math.round(total * 0.3)
  return { needsCents, wantsCents, savingsCents: total - needsCents - wantsCents }
}

/** 50/30/20 split from an income band's midpoint. */
export const budgetSplitForBand = (band: IncomeBand): BudgetSplit | null =>
  budgetSplit(bandMidpointCents(band))
