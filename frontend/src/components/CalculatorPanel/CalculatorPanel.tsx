import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { useTheme } from '../../context/ThemeContext'
import type { IncomeBand } from '../../types'
import { formatCurrency } from '../../utils/formatters'
import {
  DEFAULT_MONTHLY_CONTRIBUTION_CENTS,
  budgetSplitForBand,
  compoundGrowth,
} from '../../utils/learnCalculators'

interface Props {
  kind: 'budget' | 'growth'
  incomeBand: IncomeBand | null
}

const SAMPLE_YEARS = 20
const SAMPLE_RATE_PERCENT = 5

interface ChartColors {
  axis: string
  grid: string
  series: string
  tooltip: { backgroundColor: string; border: string; color: string }
}

const chartColors = (isDark: boolean): ChartColors =>
  isDark
    ? { axis: '#9ca3af', series: '#5cd0e6', grid: '#374151', tooltip: { backgroundColor: '#111827', border: '1px solid #374151', color: '#f3f4f6' } }
    : { axis: '#475569', series: '#0b7285', grid: '#e2e8f0', tooltip: { backgroundColor: '#ffffff', border: '1px solid #e2e8f0', color: '#0f172a' } }

const centsToDollars = (cents: number): number => cents / 100

const BudgetPanel = ({ incomeBand }: { incomeBand: IncomeBand | null }) => {
  const colors = chartColors(useTheme().isDark)
  const split = incomeBand ? budgetSplitForBand(incomeBand) : null
  if (!split) {
    return (
      <div>
        <p className="text-slate-700 dark:text-gray-300">
          See an approximate 50/30/20 split for your month.{' '}
          <Link to="/dashboard/learn?tab=you#about-you" className="text-brand-700 dark:text-brand-300 underline">
            Add your income to get the most out of Learn
          </Link>
        </p>
      </div>
    )
  }
  const rows = [
    { name: 'Needs (50%)', dollars: centsToDollars(split.needsCents) },
    { name: 'Wants (30%)', dollars: centsToDollars(split.wantsCents) },
    { name: 'Savings (20%)', dollars: centsToDollars(split.savingsCents) },
  ]
  return (
    <div>
      <p className="mb-2 text-sm text-slate-600 dark:text-gray-400">
        Approximate, based on the middle of your income range. Your real numbers will differ.
      </p>
      <div className="h-48" role="img" aria-label="Approximate 50/30/20 budget split">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
            <XAxis dataKey="name" stroke={colors.axis} tick={{ fill: colors.axis }} />
            <YAxis tickFormatter={(value: number) => formatCurrency(value)} width={80} stroke={colors.axis} tick={{ fill: colors.axis }} />
            <Tooltip formatter={(value) => formatCurrency(Number(value))} contentStyle={colors.tooltip} cursor={{ fill: colors.grid, opacity: 0.4 }} />
            <Bar dataKey="dollars" fill={colors.series} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 text-sm text-slate-700 dark:text-gray-300">
        {rows.map((row) => (
          <li key={row.name}>
            {row.name}: about {formatCurrency(row.dollars)} a month
          </li>
        ))}
      </ul>
    </div>
  )
}

const GrowthPanel = () => {
  const colors = chartColors(useTheme().isDark)
  const points = compoundGrowth(SAMPLE_YEARS, SAMPLE_RATE_PERCENT) ?? []
  const rows = points.map((point) => ({ year: point.year, dollars: centsToDollars(point.balanceCents) }))
  const last = points[points.length - 1]
  return (
    <div>
      <p className="mb-2 text-sm text-slate-600 dark:text-gray-400">
        Sample figures only: {formatCurrency(centsToDollars(DEFAULT_MONTHLY_CONTRIBUTION_CENTS))} saved each month at a{' '}
        {SAMPLE_RATE_PERCENT}% yearly rate. Real returns vary and are not guaranteed.
      </p>
      <div className="h-48" role="img" aria-label="Sample compound growth over 20 years">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
            <XAxis dataKey="year" stroke={colors.axis} tick={{ fill: colors.axis }} />
            <YAxis tickFormatter={(value: number) => formatCurrency(value)} width={80} stroke={colors.axis} tick={{ fill: colors.axis }} />
            <Tooltip formatter={(value) => formatCurrency(Number(value))} contentStyle={colors.tooltip} cursor={{ fill: colors.grid, opacity: 0.4 }} />
            <Line type="monotone" dataKey="dollars" stroke={colors.series} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {last && (
        <p className="mt-2 text-sm text-slate-700 dark:text-gray-300">
          Sample result after {SAMPLE_YEARS} years: about {formatCurrency(centsToDollars(last.balanceCents))}
        </p>
      )}
    </div>
  )
}

/** CalculatorPanel shows a small chart from local math; it never reads financial data. */
export const CalculatorPanel = ({ kind, incomeBand }: Props) => (
  <section aria-label="Calculator" className="rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-gray-900 p-4">
    <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">
      {kind === 'budget' ? 'Your 50/30/20 estimate' : 'Sample growth'}
    </h2>
    {kind === 'budget' ? <BudgetPanel incomeBand={incomeBand} /> : <GrowthPanel />}
  </section>
)
