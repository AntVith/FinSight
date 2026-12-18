import type {
  Account,
  NetWorthPoint,
  NetWorthRange,
  NetWorthSeries,
  NetWorthSummary,
  Transaction,
} from '../types'

const MIN_HISTORY_DAYS = 30

const RANGE_MONTHS: Record<NetWorthRange, number> = { '3M': 3, '6M': 6, '1Y': 12 }
// 3M and 6M step weekly; 1Y steps by calendar month to keep the line readable.
const WEEKLY_RANGES: NetWorthRange[] = ['3M', '6M']

type AccountSide = 'asset' | 'liability' | 'ignored'

const sideOf = (accountType: string): AccountSide => {
  if (accountType === 'depository' || accountType === 'investment') return 'asset'
  if (accountType === 'credit' || accountType === 'loan') return 'liability'
  return 'ignored'
}

const roundCents = (amount: number): number => Math.round(amount * 100) / 100

/** Local calendar day as YYYY-MM-DD. */
export const toDayKey = (moment: Date): string => {
  const month = String(moment.getMonth() + 1).padStart(2, '0')
  const day = String(moment.getDate()).padStart(2, '0')
  return `${moment.getFullYear()}-${month}-${day}`
}

const dayKeyFromTransaction = (transaction: Transaction): string => transaction.Date.slice(0, 10)

const addMonths = (moment: Date, months: number): Date => {
  const target = new Date(moment.getFullYear(), moment.getMonth() + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(moment.getDate(), lastDay))
  return target
}

/** Assets (depository + investment) minus liabilities (credit + loan); other types are excluded. */
export const computeNetWorth = (accounts: Account[]): NetWorthSummary => {
  let assets = 0
  let liabilities = 0
  for (const account of accounts) {
    const balance = account.balance_current ?? 0
    const side = sideOf(account.type)
    if (side === 'asset') assets += balance
    if (side === 'liability') liabilities += balance
  }
  assets = roundCents(assets)
  liabilities = roundCents(liabilities)
  return { assets, liabilities, netWorth: roundCents(assets - liabilities) }
}

/**
 * Settled transactions that can be attributed to a known account. Pending rows are left out
 * because they may still change or vanish; null AccountID rows cannot be placed on an account.
 */
const usableTransactions = (accounts: Account[], transactions: Transaction[]): Transaction[] => {
  const knownAccountIds = new Set(accounts.map((account) => account.id))
  return transactions.filter(
    (transaction) =>
      !transaction.Pending &&
      transaction.AccountID !== null &&
      knownAccountIds.has(transaction.AccountID)
  )
}

const earliestDayKey = (usable: Transaction[]): string | null => {
  let earliest: string | null = null
  for (const transaction of usable) {
    const dayKey = dayKeyFromTransaction(transaction)
    if (earliest === null || dayKey < earliest) earliest = dayKey
  }
  return earliest
}

/** Net worth at the end of `dayKey`, reversing every usable transaction dated after it. */
const netWorthAtDay = (accounts: Account[], usable: Transaction[], dayKey: string): number => {
  const outflowAfterByAccount = new Map<number, number>()
  for (const transaction of usable) {
    // Strictly after: dates carry no time, so the day itself is treated as already in the balance.
    if (dayKeyFromTransaction(transaction) > dayKey && transaction.AccountID !== null) {
      outflowAfterByAccount.set(
        transaction.AccountID,
        (outflowAfterByAccount.get(transaction.AccountID) ?? 0) + transaction.Amount
      )
    }
  }

  let total = 0
  for (const account of accounts) {
    const side = sideOf(account.type)
    if (side === 'ignored') continue
    const current = account.balance_current ?? 0
    const netOutflow = outflowAfterByAccount.get(account.id) ?? 0
    if (side === 'liability') {
      // Owed amount: charges (positive) since then raised it, payments (negative) lowered it.
      total -= current - netOutflow
    } else if (account.type === 'depository') {
      // Outflows since then drained cash that was there before; inflows added cash that was not.
      total += current + netOutflow
    } else {
      // Investment price moves are not modeled, so the balance is carried flat.
      total += current
    }
  }
  return roundCents(total)
}

/** Net worth series over the range, ending today. Points before the earliest transaction are dropped. */
export const buildNetWorthSeries = (
  accounts: Account[],
  transactions: Transaction[],
  range: NetWorthRange,
  now: Date
): NetWorthSeries => {
  const usable = usableTransactions(accounts, transactions)
  const todayKey = toDayKey(now)
  const currentNetWorth = computeNetWorth(accounts).netWorth
  const earliest = earliestDayKey(usable)

  const rangeStart = addMonths(now, -RANGE_MONTHS[range])
  const startKey = toDayKey(rangeStart)
  const pointDayKeys: string[] = []
  if (WEEKLY_RANGES.includes(range)) {
    for (let weeksBack = 0; ; weeksBack += 1) {
      const stepDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - weeksBack * 7)
      const stepKey = toDayKey(stepDate)
      if (stepKey < startKey) break
      pointDayKeys.unshift(stepKey)
    }
  } else {
    for (let monthsBack = 0; monthsBack <= RANGE_MONTHS[range]; monthsBack += 1) {
      pointDayKeys.unshift(toDayKey(addMonths(now, -monthsBack)))
    }
  }

  const points: NetWorthPoint[] =
    earliest === null
      ? []
      : pointDayKeys
          .filter((dayKey) => dayKey >= earliest)
          .map((dayKey) => ({
            date: dayKey,
            value: dayKey === todayKey ? currentNetWorth : netWorthAtDay(accounts, usable, dayKey),
          }))

  let hasEnoughHistory = false
  if (earliest !== null) {
    const earliestMoment = new Date(`${earliest}T00:00:00`)
    const historyDays = (now.getTime() - earliestMoment.getTime()) / 86_400_000
    hasEnoughHistory = historyDays >= MIN_HISTORY_DAYS && points.length >= 2
  }

  const delta =
    points.length >= 2 ? roundCents(currentNetWorth - points[0].value) : null
  return { range, points, currentNetWorth, delta, hasEnoughHistory }
}

/**
 * Net worth change since the end of the day of `since`. Null when the synced history does not
 * reach back that far (or there is none), so callers drop the clause instead of guessing.
 */
export const netWorthDeltaSince = (
  accounts: Account[],
  transactions: Transaction[],
  since: Date,
  now: Date
): number | null => {
  const usable = usableTransactions(accounts, transactions)
  const earliest = earliestDayKey(usable)
  const sinceKey = toDayKey(since)
  if (earliest === null || sinceKey < earliest) return null
  if (sinceKey >= toDayKey(now)) return 0
  const currentNetWorth = computeNetWorth(accounts).netWorth
  return roundCents(currentNetWorth - netWorthAtDay(accounts, usable, sinceKey))
}
