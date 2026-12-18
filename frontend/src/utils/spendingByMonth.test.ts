import { describe, expect, it } from 'vitest'

import type { InsightTrends } from '../types'
import { buildSpendingMonths, formatCompactDollars, topCategoriesForMonth } from './spendingByMonth'

const now = new Date(2026, 5, 15)
const month = (key: string, total: number, categories: [string, number][] = []) => ({
  month: key,
  total,
  categories: categories.map(([category_primary, categoryTotal]) => ({ category_primary, total: categoryTotal })),
})

describe('buildSpendingMonths', () => {
  it('drops leading empty months and projects the current month', () => {
    const trends: InsightTrends = {
      months: [month('2026-01', 0), month('2026-02', 0), month('2026-03', 500), month('2026-04', 0), month('2026-05', 600), month('2026-06', 300)],
    }
    const bars = buildSpendingMonths(trends, now)
    expect(bars.map((bar) => bar.label)).toEqual(['Mar', 'Apr', 'May', 'Jun'])
    expect(bars[1].total).toBe(0)
    expect(bars[3]).toMatchObject({ isCurrent: true, projected: 600, longLabel: 'June' })
    expect(bars[0].projected).toBeNull()
  })

  it('keeps at least three months when spend starts late', () => {
    const trends: InsightTrends = { months: [month('2026-03', 0), month('2026-04', 0), month('2026-05', 0), month('2026-06', 40)] }
    expect(buildSpendingMonths(trends, now).map((bar) => bar.label)).toEqual(['Apr', 'May', 'Jun'])
  })

  it('returns nothing when there is no spend or no data', () => {
    expect(buildSpendingMonths({ months: [month('2026-06', 0)] }, now)).toEqual([])
    expect(buildSpendingMonths(null, now)).toEqual([])
  })
})

describe('topCategoriesForMonth', () => {
  it('lists the top four plus everything else summing to the total', () => {
    const [bar] = buildSpendingMonths(
      { months: [month('2026-06', 1000, [['A', 400], ['B', 300], ['C', 100], ['D', 50], ['E', 30], ['F', 20]])] },
      now
    )
    const rows = topCategoriesForMonth(bar)
    expect(rows.map((row) => row.category)).toEqual(['A', 'B', 'C', 'D', 'Everything else'])
    expect(rows.reduce((sum, row) => sum + row.total, 0)).toBe(1000)
    expect(rows[4].isRemainder).toBe(true)
  })

  it('omits the remainder row when the categories cover the month', () => {
    const [bar] = buildSpendingMonths({ months: [month('2026-06', 100, [['A', 100]])] }, now)
    expect(topCategoriesForMonth(bar)).toHaveLength(1)
  })
})

describe('formatCompactDollars', () => {
  it('abbreviates thousands', () => {
    expect(formatCompactDollars(3120)).toBe('$3.1k')
    expect(formatCompactDollars(842.4)).toBe('$842')
  })
})
