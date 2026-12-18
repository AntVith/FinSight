import { useMemo, useState } from 'react'
import { Area, AreaChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import type { Account, NetWorthRange, Transaction } from '../../types'
import { formatWholeDollars } from '../../utils/checkIn'
import { buildNetWorthSeries } from '../../utils/netWorth'
import { OverviewCard, SkeletonBlock } from '../OverviewCard/OverviewCard'

interface Props {
  accounts: Account[]
  transactions: Transaction[]
  now: Date
  loading: boolean
}

const RANGES: NetWorthRange[] = ['3M', '6M', '1Y']
const DEFAULT_RANGE: NetWorthRange = '6M'
const RANGE_PHRASE: Record<NetWorthRange, string> = { '3M': '3 months', '6M': '6 months', '1Y': 'year' }

const formatSignedWhole = (amount: number): string => {
  const whole = formatWholeDollars(Math.abs(amount))
  return amount < 0 ? `-${whole}` : whole
}

const formatTick = (dayKey: string, range: NetWorthRange): string => {
  const [year, month, day] = dayKey.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', range === '1Y' ? { month: 'short' } : { month: 'short', day: 'numeric' })
}

/** Estimated net worth with a 3M / 6M / 1Y line, derived from balances and transactions. */
export const NetWorthCard = ({ accounts, transactions, now, loading }: Props) => {
  const [range, setRange] = useState<NetWorthRange>(DEFAULT_RANGE)
  const series = useMemo(
    () => buildNetWorthSeries(accounts, transactions, range, now),
    [accounts, transactions, range, now]
  )

  const showChart = series.hasEnoughHistory
  const lastPoint = series.points[series.points.length - 1]
  const firstPoint = series.points[0]
  const values = series.points.map((point) => point.value)
  const spread = values.length > 0 ? Math.max(...values) - Math.min(...values) : 0
  const pad = Math.max(spread * 0.15, 1)

  return (
    <OverviewCard labelledBy="net-worth-heading">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 id="net-worth-heading" className="text-sm text-gray-500 dark:text-gray-400">
            Net worth
          </h2>
          <span className="rounded-full bg-status-ok-bg px-2.5 py-0.5 text-xs font-medium text-status-ok-ink dark:bg-gray-800 dark:text-gray-300">
            Estimated
          </span>
        </div>
        <div role="group" aria-label="Net worth range" className="flex rounded-full bg-gray-100 p-1 dark:bg-gray-800">
          {RANGES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={range === option}
              onClick={() => setRange(option)}
              className={`rounded-full px-3.5 py-1 text-sm font-medium transition-colors ${
                range === option
                  ? 'bg-brand-600 text-white'
                  : 'text-gray-600 hover:text-gray-950 dark:text-gray-400 dark:hover:text-white'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div role="status" aria-label="Loading net worth" className="mt-3">
          <SkeletonBlock className="h-12 w-52" />
          <SkeletonBlock className="mt-3 h-4 w-40" />
          <SkeletonBlock className="mt-6 h-44 w-full" />
        </div>
      ) : (
        <>
          <p className="mt-2 text-[40px] font-semibold leading-none tracking-tight tabular-nums text-gray-950 sm:text-5xl dark:text-white">
            {formatSignedWhole(series.currentNetWorth)}
          </p>

          {showChart && series.delta !== null ? (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-gray-900 dark:text-gray-100">
              <span aria-hidden className={series.delta >= 0 ? 'text-brand-600 dark:text-brand-400' : 'text-gray-500'}>
                {series.delta >= 0 ? '\u25B2' : '\u25BC'}
              </span>
              {series.delta >= 0
                ? `+${formatWholeDollars(series.delta)} over ${RANGE_PHRASE[range]}`
                : `down ${formatWholeDollars(Math.abs(series.delta))} over ${RANGE_PHRASE[range]}`}
            </p>
          ) : (
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Not enough history yet</p>
          )}

          {showChart && lastPoint && firstPoint && (
            <div
              role="img"
              aria-label={`Net worth over ${RANGE_PHRASE[range]}: from ${formatSignedWhole(firstPoint.value)} to ${formatSignedWhole(lastPoint.value)}, estimated`}
              className="mt-4 h-44 text-brand-600 sm:h-56 dark:text-brand-400"
            >
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 224 }}>
                <AreaChart data={series.points} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
                  <defs>
                    <linearGradient id="net-worth-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="currentColor" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value: string) => formatTick(value, range)}
                    tick={{ fontSize: 12, fill: '#6b7280' }}
                    minTickGap={32}
                    interval="preserveStartEnd"
                  />
                  <YAxis hide domain={[(min: number) => min - pad, (max: number) => max + pad]} />
                  <Tooltip
                    formatter={(value) => [formatSignedWhole(Number(value)), 'Net worth']}
                    labelFormatter={(label) => formatTick(String(label), '3M')}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    fill="url(#net-worth-fill)"
                    isAnimationActive={false}
                  />
                  <ReferenceDot x={lastPoint.date} y={lastPoint.value} r={4} fill="currentColor" stroke="none" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Estimated from your accounts and transactions. Investment price changes and loan interest are not included.
          </p>
        </>
      )}
    </OverviewCard>
  )
}
