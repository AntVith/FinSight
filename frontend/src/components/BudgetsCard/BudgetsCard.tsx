import { Link } from 'react-router-dom'

import type { BudgetSummaryStatus } from '../../hooks/useBudgetSummary'
import type { BudgetLine, BudgetStatus, BudgetSummary } from '../../types'
import { formatOverage, formatWholeDollars } from '../../utils/checkIn'
import { formatCategoryName } from '../../utils/formatters'
import { monthProgress, sortBudgetLines } from '../../utils/overviewMetrics'
import { OverviewCard, SkeletonBlock } from '../OverviewCard/OverviewCard'

const MAX_LINES = 4

interface Props {
  status: BudgetSummaryStatus
  summary: BudgetSummary | null
  now: Date
  onRetry: () => void
}

const CHIP_CLASS: Record<BudgetStatus, string> = {
  ok: 'bg-status-ok-bg text-status-ok-ink dark:bg-gray-800 dark:text-gray-300',
  warning: 'bg-status-warn-bg text-status-warn-ink dark:bg-amber-400/15 dark:text-amber-200',
  over: 'bg-status-over-bg text-status-over-ink dark:bg-red-500/20 dark:text-red-200',
}

const BAR_CLASS: Record<BudgetStatus, string> = {
  ok: 'bg-brand-600 dark:bg-brand-400',
  warning: 'bg-status-warn-bar',
  over: 'bg-status-over-bar',
}

const chipText = (line: BudgetLine): string => {
  if (line.status === 'over') return `Over by ${formatOverage(line.spent - line.monthly_limit)}`
  return line.status === 'warning' ? 'On pace to go over' : 'On track'
}

interface RowProps {
  line: BudgetLine
  elapsedPercent: number
}

const BudgetRowItem = ({ line, elapsedPercent }: RowProps) => (
  <li className={line.status === 'over' ? '-mx-3 rounded-xl bg-status-over-tint px-3 py-2 dark:bg-red-500/10' : 'py-1'}>
    <div className="flex items-baseline justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-gray-950 dark:text-white">{formatCategoryName(line.category_primary)}</span>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CHIP_CLASS[line.status]}`}>{chipText(line)}</span>
      </div>
      <span className="shrink-0 text-sm tabular-nums text-gray-500 dark:text-gray-400">
        {formatWholeDollars(line.spent)} / {formatWholeDollars(line.monthly_limit)}
      </span>
    </div>
    <div className="relative mt-2 h-2 rounded-full bg-gray-100 dark:bg-gray-800">
      <div
        className={`h-full rounded-full ${BAR_CLASS[line.status]}`}
        style={{ width: `${Math.min(100, Math.max(2, line.percent_used))}%` }}
      />
      <span
        aria-hidden
        className="absolute -top-1 h-4 w-0.5 rounded bg-gray-900/70 dark:bg-white/70"
        style={{ left: `${elapsedPercent}%` }}
      />
    </div>
    {line.status === 'warning' && (
      <p className="mt-1.5 text-xs text-status-warn-ink dark:text-amber-200">
        Projected {formatWholeDollars(line.projected_spend)} by month end
      </p>
    )}
  </li>
)

/** Up to four budget lines with status, pace marker and the unbudgeted total. */
export const BudgetsCard = ({ status, summary, now, onRetry }: Props) => {
  const progress = monthProgress(now)
  const elapsedPercent = Math.round(progress.fraction * 100)
  const lines = summary ? sortBudgetLines(summary.budgets) : []
  const spentTotal = lines.reduce((sum, line) => sum + line.spent, 0)
  const limitTotal = lines.reduce((sum, line) => sum + line.monthly_limit, 0)

  return (
    <OverviewCard labelledBy="budgets-heading" className="flex flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="budgets-heading" className="text-xl font-semibold text-gray-950 dark:text-white">
          Budgets
        </h2>
        <Link to="/dashboard/budgets" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400">
          Manage budgets
        </Link>
      </div>

      {status === 'loading' && (
        <div role="status" aria-label="Loading budgets" className="mt-5 space-y-5">
          <SkeletonBlock className="h-8 w-48" />
          {[0, 1, 2].map((slot) => (
            <SkeletonBlock key={slot} className="h-10 w-full" />
          ))}
        </div>
      )}

      {status === 'error' && (
        <div className="mt-5">
          <p role="alert" className="text-sm text-status-over-ink dark:text-red-300">
            Could not load your budgets.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-full bg-gray-100 px-4 py-1.5 text-sm font-semibold text-gray-900 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && summary !== null && lines.length === 0 && (
        <div className="mt-5">
          <p className="text-sm text-gray-600 dark:text-gray-400">Set a monthly limit to see how you are pacing.</p>
          <Link
            to="/dashboard/budgets"
            className="mt-4 inline-flex rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Set a budget
          </Link>
        </div>
      )}

      {status === 'ready' && summary !== null && lines.length > 0 && (
        <>
          <p className="mt-4 text-gray-500 dark:text-gray-400">
            <span className="text-[28px] font-semibold tracking-tight tabular-nums text-gray-950 dark:text-white">
              {formatWholeDollars(spentTotal)}
            </span>{' '}
            <span className="text-sm">
              of {formatWholeDollars(limitTotal)} used, {elapsedPercent}% of the month gone
            </span>
          </p>
          <ul className="mt-5 space-y-4">
            {lines.slice(0, MAX_LINES).map((line) => (
              <BudgetRowItem key={line.category_primary} line={line} elapsedPercent={elapsedPercent} />
            ))}
          </ul>
          {lines.length > MAX_LINES && (
            <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
              and {lines.length - MAX_LINES} more in Manage budgets
            </p>
          )}
          <div className="mt-5 flex justify-between border-t border-gray-100 pt-4 text-sm text-gray-500 dark:border-white/10 dark:text-gray-400">
            <span>Not in a budget</span>
            <span className="tabular-nums">{formatWholeDollars(summary.unbudgeted_spent)} this month</span>
          </div>
        </>
      )}
    </OverviewCard>
  )
}
