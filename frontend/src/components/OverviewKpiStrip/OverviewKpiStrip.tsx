import type { ReactNode } from 'react'

import type { OverviewKpis } from '../../types'
import type { BudgetSummaryStatus } from '../../hooks/useBudgetSummary'
import { formatWholeDollars } from '../../utils/checkIn'
import { SkeletonBlock } from '../OverviewCard/OverviewCard'

interface Props {
  kpis: OverviewKpis
  ledgerLoading: boolean
  budgetsStatus: BudgetSummaryStatus
}

interface TileProps {
  label: string
  value: ReactNode
  caption: string
  over?: boolean
}

const Tile = ({ label, value, caption, over = false }: TileProps) => (
  <div className="rounded-[20px] bg-white p-5 shadow-sm sm:p-6 dark:bg-gray-900 dark:shadow-none dark:ring-1 dark:ring-white/10">
    <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
    <div
      className={`mt-2 text-[28px] font-semibold leading-tight tracking-tight tabular-nums sm:text-[32px] ${
        over ? 'text-status-over-ink dark:text-red-300' : 'text-gray-950 dark:text-white'
      }`}
    >
      {value}
    </div>
    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{caption}</p>
  </div>
)

const plural = (count: number, singular: string, pluralForm: string): string =>
  `${count} ${count === 1 ? singular : pluralForm}`

/** Cash, spent this month, left in budgets and credit owed. */
export const OverviewKpiStrip = ({ kpis, ledgerLoading, budgetsStatus }: Props) => {
  if (ledgerLoading) {
    return (
      <div role="status" aria-label="Loading summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((slot) => (
          <div key={slot} className="rounded-[20px] bg-white p-5 shadow-sm sm:p-6 dark:bg-gray-900 dark:shadow-none dark:ring-1 dark:ring-white/10">
            <SkeletonBlock className="h-4 w-16" />
            <SkeletonBlock className="mt-3 h-8 w-28" />
            <SkeletonBlock className="mt-2 h-4 w-20" />
          </div>
        ))}
      </div>
    )
  }

  const over = kpis.overBudgetCount > 0
  let budgetValue: ReactNode = 'Not set'
  let budgetCaption = 'Set a monthly limit'
  if (budgetsStatus === 'loading') {
    budgetValue = <SkeletonBlock className="h-8 w-24" />
    budgetCaption = 'Loading budgets'
  } else if (budgetsStatus === 'error') {
    budgetValue = 'Unavailable'
    budgetCaption = 'Could not load budgets'
  } else if (kpis.leftInBudgets !== null) {
    budgetValue = formatWholeDollars(kpis.leftInBudgets)
    budgetCaption = over
      ? `${plural(kpis.overBudgetCount, 'category', 'categories')} over`
      : `of ${formatWholeDollars(kpis.budgetedLimitTotal)}, ${plural(kpis.daysLeftInMonth, 'day', 'days')} left`
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Tile label="Cash" value={formatWholeDollars(kpis.cash)} caption={plural(kpis.cashAccountCount, 'account', 'accounts')} />
      <Tile
        label="Spent this month"
        value={formatWholeDollars(kpis.spentThisMonth)}
        caption={`${formatWholeDollars(kpis.projectedMonthEnd)} on pace`}
      />
      <Tile label="Left in budgets" value={budgetValue} caption={budgetCaption} over={over && budgetsStatus === 'ready'} />
      <Tile label="Credit owed" value={formatWholeDollars(kpis.creditOwed)} caption={plural(kpis.creditCardCount, 'card', 'cards')} />
    </div>
  )
}
