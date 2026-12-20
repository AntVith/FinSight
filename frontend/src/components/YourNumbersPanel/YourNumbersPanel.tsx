import { Link } from 'react-router-dom'

import { useLearn } from '../../context/LearnContext'
import { useLearnNumbers } from '../../hooks/useLearnNumbers'
import { formatCategoryName, formatCurrency } from '../../utils/formatters'
import { budgetSplitForBand } from '../../utils/learnCalculators'
import { averageMonthlySplit, depositoryCash, runwayMonths } from '../../utils/needsWants'

interface Figures {
  needs: number
  wants: number
  savings: number
  targetNeeds: number
  targetWants: number
  targetSavings: number
  runway: number | null
}

/** Illustrative figures for a $5,000 monthly income; shown only when real data is missing. */
const SAMPLE_FIGURES: Figures = {
  needs: 2400,
  wants: 1700,
  savings: 900,
  targetNeeds: 2500,
  targetWants: 1500,
  targetSavings: 1000,
  runway: 3.2,
}

interface RowProps {
  label: string
  actual: number
  target: number
}

const ShareRow = ({ label, actual, target }: RowProps) => {
  const fill = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 0
  return (
    <li className="space-y-1">
      <div className="flex justify-between text-sm text-slate-700 dark:text-gray-300">
        <span>{label}</span>
        <span>
          {formatCurrency(actual)} of {formatCurrency(target)}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-gray-800">
        <div className="h-2 rounded-full bg-brand-500" style={{ width: `${fill}%` }} />
      </div>
    </li>
  )
}

const runwayText = (runway: number | null): string =>
  runway === null ? 'No spending recorded yet, so runway is not available.' : `${runway.toFixed(1)} months of average spending`

/** Compares the learner's spending to 50/30/20 targets from their income band, computed in the browser. */
export const YourNumbersPanel = () => {
  const { profile } = useLearn()
  const { accounts, trends, status, reload } = useLearnNumbers()
  const band = profile.monthly_income_band
  const split = band ? budgetSplitForBand(band) : null
  const spend = averageMonthlySplit(trends)
  const hasData = status === 'ready' && spend.monthsCounted > 0
  const isReal = hasData && split !== null

  let figures = SAMPLE_FIGURES
  if (isReal && split) {
    const needs = spend.needs
    const wants = spend.wants
    const income = (split.needsCents + split.wantsCents + split.savingsCents) / 100
    figures = {
      needs,
      wants,
      savings: Math.max(0, income - needs - wants),
      targetNeeds: split.needsCents / 100,
      targetWants: split.wantsCents / 100,
      targetSavings: split.savingsCents / 100,
      runway: runwayMonths(depositoryCash(accounts), spend.total),
    }
  }

  return (
    <section aria-label="Your numbers" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-900">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Your numbers</h2>
      {status === 'loading' && <p role="status">Loading your numbers…</p>}
      {status === 'error' && (
        <div role="alert" className="rounded-md bg-amber-50 p-3 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
          We could not load your numbers.{' '}
          <button type="button" onClick={reload} className="underline">
            Try again
          </button>
        </div>
      )}
      {status === 'ready' && (
        <>
          <p className="text-sm text-slate-600 dark:text-gray-400">
            {isReal
              ? 'Your average monthly spending compared with a 50/30/20 split. Targets are approximate and based on your income range.'
              : split
                ? 'Sample figures for a $5,000 monthly income. Link an account to see your own.'
                : 'Sample figures for a $5,000 monthly income. Link an account and add your income range to see your own.'}
          </p>
          {!isReal && (
            <p className="text-sm font-medium text-slate-700 dark:text-gray-300">Sample figures, not your data</p>
          )}
          <ul className="space-y-3">
            <ShareRow label="Needs" actual={figures.needs} target={figures.targetNeeds} />
            <ShareRow label="Wants" actual={figures.wants} target={figures.targetWants} />
            <ShareRow label="Savings" actual={figures.savings} target={figures.targetSavings} />
          </ul>
          <p className="text-sm text-slate-700 dark:text-gray-300">Runway: {runwayText(figures.runway)}</p>
          <p className="text-xs text-slate-500 dark:text-gray-400">
            Needs covers {formatCategoryName('RENT_AND_UTILITIES')}, {formatCategoryName('FOOD_AND_DRINK')},{' '}
            {formatCategoryName('TRANSPORTATION')}, {formatCategoryName('MEDICAL')}. Dining out counts as needs
            under {formatCategoryName('FOOD_AND_DRINK')}. Everything else counts as wants. Runway uses checking and savings balances.
          </p>
          {!split && (
            <Link to="/dashboard/learn?tab=you#about-you" className="inline-flex min-h-11 items-center text-sm text-brand-700 dark:text-brand-300 underline">
              Add your income range to see your own targets
            </Link>
          )}
        </>
      )}
    </section>
  )
}
