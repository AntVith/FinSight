import type {
  BudgetLine,
  BudgetSummary,
  CheckInBudgetStatus,
  CheckInParts,
  OverBudgetAlert,
  OverBudgetAlertRow,
  Transaction,
} from '../types'
import { formatCategoryName } from './formatters'
import { toDayKey } from './netWorth'
import { isSpendOutflow } from './spendingFromTransactions'

const MAX_ALERT_ROWS = 5

export interface CheckInInput {
  now: Date
  /** Start of the previous visit; null or invalid means first visit. */
  baseline: Date | null
  /** Null when the ledger failed to load: the spending clause is dropped. */
  transactions: Transaction[] | null
  /** Null when the budgets request failed: the budgets clause is dropped. */
  budgets: BudgetSummary | null
  /** Net worth change since the baseline; null when history is too short. */
  netWorthDelta: number | null
  /** Current net worth, used on a first visit; null when unavailable. */
  netWorthCurrent: number | null
}

export const formatWholeDollars = (amount: number): string => {
  const whole = Math.round(Math.abs(amount)).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  })
  return amount < 0 && Math.round(Math.abs(amount)) > 0 ? `-${whole}` : whole
}

/** Whole dollars, but cents for an overage under $1 so a row never reads "$0 over". */
export const formatOverage = (amount: number): string => {
  if (amount >= 1) return formatWholeDollars(amount)
  return `$${Math.max(0.01, Math.round(amount * 100) / 100).toFixed(2)}`
}

const joinClauses = (clauses: string[]): string => {
  if (clauses.length <= 1) return clauses.join('')
  if (clauses.length === 2) return `${clauses[0]} and ${clauses[1]}`
  return `${clauses.slice(0, -1).join(', ')}, and ${clauses[clauses.length - 1]}`
}

const capitalizeFirst = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

const formatBaselineLabel = (baseline: Date): string =>
  `Since ${baseline.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`

/**
 * Settled spending (see `isSpendOutflow`) dated after `afterDayKey` (exclusive) up to today.
 * Exclusive because transactions carry a date without a time: the baseline day itself may already
 * have been seen, so counting it could repeat spending the user saw last time.
 */
const sumSettledOutflows = (
  transactions: Transaction[],
  afterDayKey: string,
  todayKey: string
): number => {
  let total = 0
  for (const transaction of transactions) {
    const dayKey = transaction.Date.slice(0, 10)
    if (!transaction.Pending && isSpendOutflow(transaction) && dayKey > afterDayKey && dayKey <= todayKey) {
      total += transaction.Amount
    }
  }
  return total
}

const pluralBudgets = (count: number): string => (count === 1 ? 'budget is' : 'budgets are')

interface BudgetFindings {
  status: CheckInBudgetStatus | null
  overCategories: string[]
  warningCategories: string[]
}

const summarizeBudgets = (budgets: BudgetSummary | null): BudgetFindings => {
  if (budgets === null || budgets.budgets.length === 0) {
    return { status: null, overCategories: [], warningCategories: [] }
  }
  const nameOf = (line: BudgetLine): string => formatCategoryName(line.category_primary)
  const overCategories = budgets.budgets.filter((line) => line.status === 'over').map(nameOf)
  const warningCategories = budgets.budgets.filter((line) => line.status === 'warning').map(nameOf)
  let status: CheckInBudgetStatus = 'ok'
  if (overCategories.length > 0) status = 'over'
  else if (warningCategories.length > 0) status = 'warning'
  return { status, overCategories, warningCategories }
}

/** Mid-sentence form of the budgets clause for a first visit, which describes the month as it stands. */
const budgetClause = (findings: BudgetFindings): string | null => {
  if (findings.status === 'over') {
    return findings.overCategories.length === 1
      ? `${findings.overCategories[0]} is over its limit`
      : `${findings.overCategories.length} ${pluralBudgets(findings.overCategories.length)} over`
  }
  if (findings.status === 'warning') {
    return findings.warningCategories.length === 1
      ? `${findings.warningCategories[0].toLowerCase()} is on pace to pass its limit`
      : `${findings.warningCategories.length} budgets are on pace to pass their limits`
  }
  if (findings.status === 'ok') return 'your budgets are on track'
  return null
}

const firstVisitBudgetClause = (findings: BudgetFindings): string | null => {
  if (findings.status === 'over' && findings.overCategories.length === 1) {
    return '1 budget is over'
  }
  return budgetClause(findings)
}

/** Builds the check-in label, sentence and structured parts. Pure: `now` and the baseline are injected. */
export const buildCheckIn = (input: CheckInInput): CheckInParts => {
  const { now, transactions, budgets, netWorthDelta, netWorthCurrent } = input
  const baseline =
    input.baseline !== null && !Number.isNaN(input.baseline.getTime()) && input.baseline <= now
      ? input.baseline
      : null
  const isFirstVisit = baseline === null
  const todayKey = toDayKey(now)
  const findings = summarizeBudgets(budgets)

  let spentAmount: number | null = null
  if (transactions !== null) {
    if (baseline !== null) {
      spentAmount = sumSettledOutflows(transactions, toDayKey(baseline), todayKey)
    } else {
      const monthStartExclusive = toDayKey(new Date(now.getFullYear(), now.getMonth(), 0))
      spentAmount = sumSettledOutflows(transactions, monthStartExclusive, todayKey)
    }
  }
  const roundedDelta = netWorthDelta === null ? null : Math.round(netWorthDelta)

  const clauses: string[] = []
  if (isFirstVisit) {
    if (spentAmount !== null && Math.round(spentAmount) > 0) {
      clauses.push(`${formatWholeDollars(spentAmount)} spent this month`)
    }
    const budgetText = firstVisitBudgetClause(findings)
    if (budgetText !== null) clauses.push(budgetText)
    if (netWorthCurrent !== null) {
      clauses.push(`net worth is ${formatWholeDollars(netWorthCurrent)}`)
    }
  } else {
    if (spentAmount !== null) {
      clauses.push(
        Math.round(spentAmount) > 0
          ? `You spent ${formatWholeDollars(spentAmount)}`
          : 'You have no new spending'
      )
    }
    const budgetText = budgetClause(findings)
    if (budgetText !== null) clauses.push(budgetText)
    if (roundedDelta !== null && roundedDelta !== 0) {
      clauses.push(`net worth is ${roundedDelta > 0 ? 'up' : 'down'} ${formatWholeDollars(Math.abs(roundedDelta))}`)
    }
  }

  let sentence: string | null = null
  if (isFirstVisit) {
    sentence =
      clauses.length > 0
        ? `Here is where you stand today: ${joinClauses(clauses)}.`
        : 'Here is where you stand today.'
    // With nothing at all to show, the caller should treat it as a failure, not a bare greeting.
    if (transactions === null && budgets === null && netWorthCurrent === null) sentence = null
  } else if (clauses.length > 0) {
    sentence = `${capitalizeFirst(joinClauses(clauses))}.`
  }

  return {
    label: baseline === null ? 'Today' : formatBaselineLabel(baseline),
    isFirstVisit,
    sentence,
    spentAmount,
    budgetStatus: findings.status,
    overCategories: findings.overCategories,
    warningCategories: findings.warningCategories,
    netWorthDelta: roundedDelta,
    netWorthCurrent,
  }
}

/**
 * Alert data for budgets whose status is `over`. Pace warnings never count: a projection is not a
 * fact. Returns null when budgets are missing or none are over.
 */
export const buildOverBudgetAlert = (budgets: BudgetSummary | null): OverBudgetAlert | null => {
  if (budgets === null) return null
  const overLines = budgets.budgets
    .filter((line) => line.status === 'over')
    .map((line) => ({ line, overage: line.spent - line.monthly_limit }))
    .sort(
      (first, second) =>
        second.overage - first.overage ||
        first.line.category_primary.localeCompare(second.line.category_primary)
    )
  if (overLines.length === 0) return null

  const rows: OverBudgetAlertRow[] = overLines.slice(0, MAX_ALERT_ROWS).map(({ line, overage }) => {
    const category = formatCategoryName(line.category_primary)
    return {
      category,
      overBy: overage,
      limit: line.monthly_limit,
      text: `${category}, ${formatOverage(overage)} over ${formatWholeDollars(line.monthly_limit)}`,
    }
  })

  const sentence =
    overLines.length === 1
      ? `${rows[0].category} is ${formatOverage(rows[0].overBy)} over its ${formatWholeDollars(rows[0].limit)} budget.`
      : `${overLines.length} budgets are over their limits.`

  return {
    count: overLines.length,
    sentence,
    rows,
    hiddenCount: Math.max(0, overLines.length - MAX_ALERT_ROWS),
  }
}
