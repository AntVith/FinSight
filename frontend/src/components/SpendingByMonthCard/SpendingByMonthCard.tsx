import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { fetchInsightTrends } from '../../api/client'
import type { InsightTrends, SpendingMonthBar } from '../../types'
import { formatWholeDollars } from '../../utils/checkIn'
import { formatCategoryName } from '../../utils/formatters'
import { buildSpendingMonths, formatCompactDollars, topCategoriesForMonth } from '../../utils/spendingByMonth'
import { OverviewCard, SkeletonBlock } from '../OverviewCard/OverviewCard'

interface Props {
  /** Changes when the data is refreshed (Update data), which refetches the trends. */
  refreshKey: string | null
  now: Date
}

interface ChartRow {
  monthKey: string
  label: string
  spent: number
  /** Gap between spend so far and the month-end projection; zero for past months. */
  projectedExtra: number
  isCurrent: boolean
  projected: number | null
}

interface TickProps {
  x?: number | string
  y?: number | string
  payload?: { value: string }
}

interface LabelRenderProps {
  x?: number | string
  y?: number | string
  width?: number | string
  index?: number
}

const toRow = (bar: SpendingMonthBar): ChartRow => ({
  monthKey: bar.monthKey,
  label: bar.label,
  spent: bar.total,
  projectedExtra: bar.projected !== null ? Math.max(0, bar.projected - bar.total) : 0,
  isCurrent: bar.isCurrent,
  projected: bar.projected,
})

/** Month-by-month settled spending with a drill-in to the top categories of the selected month. */
export const SpendingByMonthCard = ({ refreshKey, now }: Props) => {
  const [trends, setTrends] = useState<InsightTrends | null>(null)
  const [loadBusy, setLoadBusy] = useState(true)
  const [loadErrorMessage, setLoadErrorMessage] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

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
  }, [refreshKey, reloadToken])

  const bars = useMemo(() => buildSpendingMonths(trends, now), [trends, now])
  const rows = useMemo(() => bars.map(toRow), [bars])
  const selectedBar = bars.find((bar) => bar.monthKey === selectedKey) ?? bars.find((bar) => bar.isCurrent) ?? bars[bars.length - 1]
  const categoryRows = selectedBar ? topCategoriesForMonth(selectedBar) : []
  const largestCategory = Math.max(1, ...categoryRows.map((row) => row.total))
  const currentBar = bars.find((bar) => bar.isCurrent)

  const renderTick = ({ x = 0, y = 0, payload }: TickProps) => {
    const bar = bars.find((candidate) => candidate.monthKey === payload?.value)
    if (!bar) return <g />
    const selected = bar.monthKey === selectedBar?.monthKey
    const activate = () => setSelectedKey(bar.monthKey)
    const handleKeyDown = (event: KeyboardEvent<SVGGElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        activate()
      }
    }
    return (
      <g
        transform={`translate(${Number(x)},${Number(y)})`}
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={`${bar.longLabel}, ${formatWholeDollars(bar.total)}`}
        onClick={activate}
        onKeyDown={handleKeyDown}
        className="cursor-pointer outline-none focus-visible:[&>rect]:stroke-brand-600"
      >
        <rect x={-24} y={-6} width={48} height={32} rx={8} fill="transparent" strokeWidth={2} stroke="transparent" />
        <text
          y={14}
          textAnchor="middle"
          fontSize={12}
          className={selected || bar.isCurrent ? 'fill-brand-600 dark:fill-brand-400' : 'fill-gray-500 dark:fill-gray-400'}
          fontWeight={selected || bar.isCurrent ? 700 : 400}
        >
          {bar.label}
        </text>
      </g>
    )
  }

  const renderSpentLabel = ({ x = 0, y = 0, width = 0, index = 0 }: LabelRenderProps) => {
    const row = rows[index]
    if (!row || row.isCurrent) return null
    return (
      <text
        x={Number(x) + Number(width) / 2}
        y={Number(y) - 6}
        textAnchor="middle"
        fontSize={12}
        fontWeight={600}
        className="fill-gray-900 dark:fill-gray-100"
      >
        {formatCompactDollars(row.spent)}
      </text>
    )
  }

  const renderProjectionLabel = ({ x = 0, y = 0, width = 0, index = 0 }: LabelRenderProps) => {
    const row = rows[index]
    if (!row || !row.isCurrent || row.projected === null) return null
    return (
      <text
        x={Number(x) + Number(width) / 2}
        y={Number(y) - 6}
        textAnchor="middle"
        fontSize={12}
        fontWeight={600}
        className="fill-brand-600 dark:fill-brand-400"
      >
        {`on pace ${formatCompactDollars(row.projected)}`}
      </text>
    )
  }

  return (
    <OverviewCard labelledBy="spending-by-month-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="spending-by-month-heading" className="text-xl font-semibold text-gray-950 dark:text-white">
          Spending by month
        </h2>
        <span className="text-sm text-gray-500 dark:text-gray-400">Settled transactions</span>
      </div>

      {loadBusy && (
        <div role="status" aria-label="Loading trends" className="mt-5">
          <SkeletonBlock className="h-4 w-56" />
          <SkeletonBlock className="mt-4 h-56 w-full" />
        </div>
      )}

      {!loadBusy && loadErrorMessage && (
        <div className="mt-5">
          <p role="alert" className="text-sm text-status-over-ink dark:text-red-300">
            {loadErrorMessage}
          </p>
          <button
            type="button"
            onClick={() => setReloadToken((token) => token + 1)}
            className="mt-3 rounded-full bg-gray-100 px-4 py-1.5 text-sm font-semibold text-gray-900 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            Try again
          </button>
        </div>
      )}

      {!loadBusy && !loadErrorMessage && bars.length === 0 && (
        <p className="mt-5 text-sm text-gray-500 dark:text-gray-400">
          No spending to compare yet. Sync your accounts to see month-over-month trends.
        </p>
      )}

      {!loadBusy && !loadErrorMessage && bars.length > 0 && selectedBar && (
        <>
          <ul aria-hidden className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500 dark:text-gray-400">
            <li className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-brand-200 dark:bg-brand-400/30" />
              Past months
            </li>
            {currentBar && (
              <>
                <li className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm bg-brand-600 dark:bg-brand-400" />
                  {currentBar.longLabel} so far
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm border border-dashed border-brand-600 dark:border-brand-400" />
                  On pace
                </li>
              </>
            )}
          </ul>

          <p className="sr-only">
            {bars.map((bar) => `${bar.longLabel} ${formatWholeDollars(bar.total)}`).join(', ')}.
          </p>

          <div className="mt-2 h-60 text-brand-600 dark:text-brand-400">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 560, height: 240 }}>
              <BarChart data={rows} margin={{ top: 28, right: 8, bottom: 0, left: 8 }} barCategoryGap="22%">
                <XAxis dataKey="monthKey" tickLine={false} axisLine={false} tick={renderTick} interval={0} height={32} />
                <YAxis hide domain={[0, 'dataMax']} />
                <Tooltip
                  cursor={false}
                  formatter={(value, name) => [formatWholeDollars(Number(value)), name === 'spent' ? 'Spent' : 'Projected extra']}
                  labelFormatter={(label) => bars.find((bar) => bar.monthKey === label)?.longLabel ?? String(label)}
                />
                <Bar
                  dataKey="spent"
                  stackId="month"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                  className="cursor-pointer"
                  onClick={(_, index) => setSelectedKey(rows[index]?.monthKey ?? null)}
                >
                  {rows.map((row) => (
                    <Cell
                      key={row.monthKey}
                      className={
                        row.isCurrent
                          ? 'fill-brand-600 dark:fill-brand-400'
                          : row.monthKey === selectedBar.monthKey
                            ? 'fill-brand-400 dark:fill-brand-400/60'
                            : 'fill-brand-200 dark:fill-brand-400/30'
                      }
                    />
                  ))}
                  <LabelList dataKey="spent" content={renderSpentLabel} />
                </Bar>
                <Bar dataKey="projectedExtra" stackId="month" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {rows.map((row) => (
                    <Cell
                      key={row.monthKey}
                      fill="transparent"
                      stroke={row.isCurrent ? 'currentColor' : 'none'}
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                    />
                  ))}
                  <LabelList dataKey="projectedExtra" content={renderProjectionLabel} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 border-t border-gray-100 pt-4 dark:border-white/10">
            <h3 className="text-sm text-gray-500 dark:text-gray-400">{selectedBar.longLabel} by category</h3>
            <ul aria-label={`${selectedBar.longLabel} by category`} className="mt-3 space-y-2.5">
              {categoryRows.map((row) => (
                <li key={row.category} className="grid grid-cols-[7.5rem_1fr_4.5rem] items-center gap-3 text-sm sm:grid-cols-[8.5rem_1fr_5rem]">
                  <span className="truncate text-gray-800 dark:text-gray-200">
                    {row.isRemainder ? row.category : formatCategoryName(row.category)}
                  </span>
                  <span className="h-2 rounded-full bg-gray-100 dark:bg-gray-800">
                    <span
                      className={`block h-full rounded-full ${row.isRemainder ? 'bg-brand-200 dark:bg-brand-400/40' : 'bg-brand-600 dark:bg-brand-400'}`}
                      style={{ width: `${Math.max(2, (row.total / largestCategory) * 100)}%` }}
                    />
                  </span>
                  <span className="text-right tabular-nums text-gray-600 dark:text-gray-400">{formatWholeDollars(row.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </OverviewCard>
  )
}
