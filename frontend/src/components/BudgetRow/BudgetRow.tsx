import type { BudgetLine, BudgetStatus } from '../../types'
import { formatCategoryName, formatCurrency } from '../../utils/formatters'

interface Props {
  budgetLine: BudgetLine
  isCurrentMonth: boolean
  onEdit: (budgetLine: BudgetLine) => void
  onRemove: (budgetLine: BudgetLine) => void
  removeBusy: boolean
}

const barColors: Record<BudgetStatus, string> = {
  ok: 'bg-brand-600 dark:bg-brand-400',
  warning: 'bg-status-warn-bar',
  over: 'bg-status-over-bar',
}

const statusLabels: Record<BudgetStatus, string> = {
  ok: 'On track',
  warning: 'On pace to overspend',
  over: 'Over budget',
}

const statusBadgeClasses: Record<BudgetStatus, string> = {
  ok: 'bg-status-ok-bg text-status-ok-ink dark:bg-white/10 dark:text-gray-200',
  warning: 'bg-status-warn-bg text-status-warn-ink dark:bg-amber-900/30 dark:text-amber-300',
  over: 'bg-status-over-bg text-status-over-ink dark:bg-red-900/30 dark:text-red-300',
}

export const BudgetRow = ({ budgetLine, isCurrentMonth, onEdit, onRemove, removeBusy }: Props) => {
  const filledPercent = Math.min(100, Math.max(0, budgetLine.percent_used))
  const overBy = budgetLine.spent - budgetLine.monthly_limit

  return (
    <li className="rounded-3xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.03] px-5 py-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-semibold text-gray-950 dark:text-white">
            {formatCategoryName(budgetLine.category_primary)}
          </h3>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusBadgeClasses[budgetLine.status]}`}
          >
            {statusLabels[budgetLine.status]}
          </span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <button
            type="button"
            onClick={() => onEdit(budgetLine)}
            className="font-medium text-brand-700 dark:text-brand-300 hover:underline"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onRemove(budgetLine)}
            disabled={removeBusy}
            className="font-medium text-gray-500 dark:text-gray-400 hover:text-red-600 disabled:opacity-60"
          >
            {removeBusy ? 'Removing…' : 'Remove'}
          </button>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label={`${formatCategoryName(budgetLine.category_primary)} budget used`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(filledPercent)}
        className="h-2.5 w-full rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden"
      >
        <div
          className={`h-full rounded-full transition-all ${barColors[budgetLine.status]}`}
          style={{ width: `${filledPercent}%` }}
        />
      </div>

      <div className="flex flex-wrap justify-between gap-2 text-sm text-gray-600 dark:text-gray-400">
        <span>
          {formatCurrency(budgetLine.spent)} of {formatCurrency(budgetLine.monthly_limit)} (
          {Math.round(budgetLine.percent_used)}%)
        </span>
        <span>
          {overBy > 0
            ? `${formatCurrency(overBy)} over`
            : `${formatCurrency(budgetLine.remaining)} left`}
          {isCurrentMonth && budgetLine.status !== 'over'
            ? `, projected ${formatCurrency(budgetLine.projected_spend)}`
            : ''}
        </span>
      </div>
    </li>
  )
}
