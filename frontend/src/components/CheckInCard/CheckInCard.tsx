import { useId, useState } from 'react'
import { Link } from 'react-router-dom'

import type { CheckInParts, OverBudgetAlert } from '../../types'
import { formatWholeDollars } from '../../utils/checkIn'
import { OverviewCard, SkeletonBlock } from '../OverviewCard/OverviewCard'

export type CheckInState = 'loading' | 'ready' | 'error'

interface Props {
  state: CheckInState
  checkIn: CheckInParts | null
  alert: OverBudgetAlert | null
  onRetry: () => void
}

const BOLD_PATTERN = /(net worth is (?:up |down )?-?\$[\d,]+|\$[\d,]+(?: spent)?|\d+ budgets? (?:is|are) over)/g

/** Bolds the numbers and the flagged clauses of the sentence, as in the mockup. */
const renderSentence = (sentence: string) =>
  sentence
    .split(BOLD_PATTERN)
    .map((part, index) =>
      index % 2 === 1 ? (
        <strong key={index} className="font-semibold text-gray-950 dark:text-white">
          {part}
        </strong>
      ) : (
        part
      )
    )

const spendingDetail = (checkIn: CheckInParts): string => {
  if (checkIn.spentAmount === null) return 'Spending is not available right now.'
  const spent = formatWholeDollars(checkIn.spentAmount)
  return checkIn.isFirstVisit
    ? `${spent} spent so far this month, settled transactions only.`
    : `${spent} of settled spending since ${checkIn.label.replace('Since ', '')}.`
}

const budgetsDetail = (checkIn: CheckInParts): string => {
  if (checkIn.budgetStatus === null) return 'No budget information to compare.'
  const parts: string[] = []
  if (checkIn.overCategories.length > 0) parts.push(`Over: ${checkIn.overCategories.join(', ')}.`)
  if (checkIn.warningCategories.length > 0) {
    parts.push(`On pace to pass the limit: ${checkIn.warningCategories.join(', ')}.`)
  }
  return parts.length > 0 ? parts.join(' ') : 'Every budget is on track.'
}

const netWorthDetail = (checkIn: CheckInParts): string => {
  if (checkIn.isFirstVisit) {
    return checkIn.netWorthCurrent === null
      ? 'Net worth needs a linked account.'
      : `${formatWholeDollars(checkIn.netWorthCurrent)} today. Estimated from your accounts and transactions.`
  }
  if (checkIn.netWorthDelta === null) return 'Not enough history to compare yet.'
  if (checkIn.netWorthDelta === 0) return 'Unchanged. Estimated from your accounts and transactions.'
  const direction = checkIn.netWorthDelta > 0 ? 'Up' : 'Down'
  return `${direction} ${formatWholeDollars(Math.abs(checkIn.netWorthDelta))}. Estimated from your accounts and transactions.`
}

const OverBudgetAlertRow = ({ alert }: { alert: OverBudgetAlert }) => {
  const listId = useId()
  const [expanded, setExpanded] = useState(false)
  const hasList = alert.count > 1
  return (
    <div
      role="group"
      aria-label="Budget alert"
      className="mt-4 rounded-[14px] border border-red-200 bg-status-over-tint px-4 py-3 dark:border-red-400/30 dark:bg-red-500/10"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-status-over-ink text-xs font-bold text-white"
          >
            !
          </span>
          <span className="rounded-full bg-status-over-bg px-2.5 py-0.5 text-xs font-semibold text-status-over-ink dark:bg-red-500/20 dark:text-red-200">
            Over budget
          </span>
        </div>
        <p className="text-sm text-gray-900 sm:flex-1 dark:text-gray-100">
          {alert.count === 1 ? (
            <>
              <strong className="font-semibold">{alert.rows[0].category}</strong>
              {alert.sentence.slice(alert.rows[0].category.length)}
            </>
          ) : (
            <>
              <strong className="font-semibold">{alert.count} budgets</strong>
              {alert.sentence.slice(`${alert.count} budgets`.length)}
            </>
          )}
        </p>
        {hasList && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => setExpanded((value) => !value)}
            className="w-fit rounded-md px-2 py-1 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
          >
            {expanded ? 'Hide' : 'Show'}
          </button>
        )}
        <Link
          to="/dashboard/budgets"
          className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-brand-600 hover:underline sm:min-h-0 dark:text-brand-400"
        >
          View budgets
          <span aria-hidden className="ml-1">
            &rsaquo;
          </span>
        </Link>
      </div>
      {hasList && expanded && (
        <ul id={listId} className="mt-3 divide-y divide-red-100 border-t border-red-100 text-sm dark:divide-white/10 dark:border-white/10">
          {alert.rows.map((row) => (
            <li key={row.category} className="flex justify-between gap-3 py-2 sm:pl-8">
              <span className="text-gray-800 dark:text-gray-200">{row.category}</span>
              <span className="font-medium text-status-over-ink dark:text-red-300">
                {row.text.slice(row.category.length + 2)}
              </span>
            </li>
          ))}
          {alert.hiddenCount > 0 && (
            <li className="py-2 text-gray-600 sm:pl-8 dark:text-gray-400">and {alert.hiddenCount} more</li>
          )}
        </ul>
      )}
    </div>
  )
}

/** The one-line check-in with an optional over-budget alert row inside the same card. */
export const CheckInCard = ({ state, checkIn, alert, onRetry }: Props) => {
  const detailsId = useId()
  const [detailsOpen, setDetailsOpen] = useState(false)

  return (
    <OverviewCard labelledBy="checkin-heading">
      <h2 id="checkin-heading" className="sr-only">
        Check-in
      </h2>

      {state === 'loading' && (
        <div role="status" aria-label="Loading your check-in" className="flex min-h-8 items-center gap-4">
          <SkeletonBlock className="h-6 w-24 rounded-full" />
          <SkeletonBlock className="h-5 flex-1" />
        </div>
      )}

      {state === 'error' && (
        <div className="flex min-h-8 items-center gap-3">
          <span
            aria-hidden
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-status-warn-bg text-xs font-bold text-status-warn-ink"
          >
            !
          </span>
          <p role="alert" className="flex-1 text-base text-gray-900 dark:text-gray-100">
            We could not load your check-in.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-full bg-gray-100 px-4 py-1.5 text-sm font-semibold text-gray-900 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            Try again
          </button>
        </div>
      )}

      {state === 'ready' && checkIn !== null && checkIn.sentence !== null && (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <span
              className={`w-fit shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                checkIn.isFirstVisit
                  ? 'bg-status-ok-bg text-status-ok-ink dark:bg-gray-800 dark:text-gray-200'
                  : 'bg-brand-100 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
              }`}
            >
              {checkIn.label}
            </span>
            <p className="text-base text-gray-800 sm:flex-1 sm:text-lg dark:text-gray-200">
              {renderSentence(checkIn.sentence)}
            </p>
            <button
              type="button"
              aria-expanded={detailsOpen}
              aria-controls={detailsId}
              onClick={() => setDetailsOpen((value) => !value)}
              className="w-fit shrink-0 rounded-md text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              Details
              <span aria-hidden className="ml-1 inline-block">
                {detailsOpen ? '\u2303' : '\u2304'}
              </span>
            </button>
          </div>
          {detailsOpen && (
            <div id={detailsId} className="mt-4 border-t border-gray-100 pt-4 dark:border-white/10">
              <div className="grid gap-4 text-sm sm:grid-cols-3 sm:gap-6">
                <div>
                  <h3 className="font-semibold text-gray-950 dark:text-white">Spending</h3>
                  <p className="mt-1 text-gray-600 dark:text-gray-400">{spendingDetail(checkIn)}</p>
                </div>
                <div>
                  <h3 className="font-semibold text-gray-950 dark:text-white">Budgets</h3>
                  <p className="mt-1 text-gray-600 dark:text-gray-400">{budgetsDetail(checkIn)}</p>
                </div>
                <div>
                  <h3 className="font-semibold text-gray-950 dark:text-white">Net worth</h3>
                  <p className="mt-1 text-gray-600 dark:text-gray-400">{netWorthDetail(checkIn)}</p>
                </div>
              </div>
              <a href="#insights" className="mt-4 inline-block text-sm font-medium text-brand-600 underline dark:text-brand-400">
                See insights below
              </a>
            </div>
          )}
        </>
      )}

      {alert !== null && <OverBudgetAlertRow alert={alert} />}
    </OverviewCard>
  )
}
