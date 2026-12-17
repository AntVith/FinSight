import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { fetchInsightTrends } from '../../api/client'
import type { InsightTrends } from '../../types'
import { formatCategoryName, formatCurrency } from '../../utils/formatters'

interface Props {
  refreshKey: number | null
}

const MAX_CHART_CATEGORIES = 5
const BAR_COLORS = ['#0d6efd', '#6f42c1', '#d63384', '#fd7e14', '#198754']

const currentMonthKey = (): string => {
  const now = new Date()
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
}

const formatMonthTick = (monthKey: string, monthToDateKey: string): string => {
  const [year, month] = monthKey.split('-').map(Number)
  const label = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(undefined, {
    month: 'short',
    timeZone: 'UTC',
  })
  return monthKey === monthToDateKey ? `${label} (month to date)` : label
}

export const InsightTrendChart = ({ refreshKey }: Props) => {
  const [trends, setTrends] = useState<InsightTrends | null>(null)
  const [loadBusy, setLoadBusy] = useState(true)
  const [loadErrorMessage, setLoadErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const handle = window.setTimeout(() => {
      void (async () => {
        setLoadBusy(true)
        setLoadErrorMessage(null)
        try {
          const loadedTrends = await fetchInsightTrends(6)
          if (!cancelled) setTrends(loadedTrends)
        } catch {
          if (!cancelled) setLoadErrorMessage('Could not load your spending trends.')
        } finally {
          if (!cancelled) setLoadBusy(false)
        }
      })()
    }, 0)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [refreshKey])

  const monthToDateKey = currentMonthKey()

  const { chartRows, chartCategories } = useMemo(() => {
    const months = trends?.months ?? []
    const totalsByCategory = new Map<string, number>()
    for (const month of months) {
      for (const category of month.categories) {
        totalsByCategory.set(
          category.category_primary,
          (totalsByCategory.get(category.category_primary) ?? 0) + category.total
        )
      }
    }
    const rankedCategories = [...totalsByCategory.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, MAX_CHART_CATEGORIES)
      .map(([categoryName]) => categoryName)
    const rows = months.map((month) => {
      const row: Record<string, string | number> = {
        monthLabel: formatMonthTick(month.month, monthToDateKey),
      }
      for (const categoryName of rankedCategories) {
        row[categoryName] =
          month.categories.find((category) => category.category_primary === categoryName)?.total ?? 0
      }
      return row
    })
    return { chartRows: rows, chartCategories: rankedCategories }
  }, [trends, monthToDateKey])

  const months = trends?.months ?? []
  const hasSpend = months.some((month) => month.total > 0)
  const latestMonth = months[months.length - 1]
  const priorMonth = months[months.length - 2]

  return (
    <section
      aria-labelledby="insight-trends-heading"
      className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 text-gray-900 dark:text-gray-50"
    >
      <h2 id="insight-trends-heading" className="text-lg font-semibold mb-1">
        Spending by month
      </h2>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
        Settled spending only; the current month is month to date.
      </p>

      {loadBusy && (
        <p role="status" className="text-sm text-gray-500 dark:text-gray-400">
          Loading trends…
        </p>
      )}

      {!loadBusy && loadErrorMessage && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {loadErrorMessage}
        </p>
      )}

      {!loadBusy && !loadErrorMessage && !hasSpend && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          No spending to compare yet. Sync your accounts to see month-over-month trends.
        </p>
      )}

      {!loadBusy && !loadErrorMessage && hasSpend && (
        <>
          {latestMonth && priorMonth && (
            <p className="text-sm mb-4">
              <span className="font-semibold">{formatCurrency(latestMonth.total)}</span> so far this month,
              versus {formatCurrency(priorMonth.total)} last month.
            </p>
          )}
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartRows}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(value: number) => `$${value}`} />
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Legend formatter={(value: string) => formatCategoryName(value)} />
                {chartCategories.map((categoryName, index) => (
                  <Bar
                    key={categoryName}
                    dataKey={categoryName}
                    fill={BAR_COLORS[index % BAR_COLORS.length]}
                    radius={[4, 4, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </section>
  )
}
