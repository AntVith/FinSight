import type { InsightTrends, SpendingMonthBar } from '../types'
import { monthProgress, projectMonthEnd } from './overviewMetrics'

const MIN_MONTHS_KEPT = 3
const TOP_CATEGORY_COUNT = 4

const monthKeyOf = (moment: Date): string =>
  `${moment.getFullYear()}-${String(moment.getMonth() + 1).padStart(2, '0')}`

const monthName = (monthKey: string, style: 'short' | 'long'): string => {
  const [year, month] = monthKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', {
    month: style,
    timeZone: 'UTC',
  })
}

/**
 * One bar per month. Leading months with no spend are dropped (but at least three are kept when the
 * API returned that many); the current month gets a month-end projection.
 */
export const buildSpendingMonths = (trends: InsightTrends | null, now: Date): SpendingMonthBar[] => {
  const months = trends?.months ?? []
  let firstSpendIndex = months.findIndex((month) => month.total > 0)
  if (firstSpendIndex === -1) return []
  firstSpendIndex = Math.min(firstSpendIndex, Math.max(0, months.length - MIN_MONTHS_KEPT))

  const currentKey = monthKeyOf(now)
  const progress = monthProgress(now)
  return months.slice(firstSpendIndex).map((month) => {
    const isCurrent = month.month === currentKey
    return {
      monthKey: month.month,
      label: monthName(month.month, 'short'),
      longLabel: monthName(month.month, 'long'),
      total: month.total,
      isCurrent,
      projected: isCurrent ? projectMonthEnd(month.total, progress) : null,
      categories: month.categories,
    }
  })
}

export interface CategoryShare {
  category: string
  total: number
  isRemainder: boolean
}

/** Top four categories of a month plus "Everything else" so the rows sum to the month total. */
export const topCategoriesForMonth = (bar: SpendingMonthBar): CategoryShare[] => {
  const ranked = [...bar.categories].sort((first, second) => second.total - first.total)
  const top = ranked.slice(0, TOP_CATEGORY_COUNT).map((category) => ({
    category: category.category_primary,
    total: category.total,
    isRemainder: false,
  }))
  const topSum = top.reduce((sum, row) => sum + row.total, 0)
  const remainder = Math.round((bar.total - topSum) * 100) / 100
  return remainder > 0 ? [...top, { category: 'Everything else', total: remainder, isRemainder: true }] : top
}

/** Compact label such as $3.1k; amounts under 1,000 stay whole dollars. */
export const formatCompactDollars = (amount: number): string =>
  amount >= 1000 ? `$${(amount / 1000).toFixed(1)}k` : `$${Math.round(amount)}`
