import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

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

const centsToDollars = (cents: number): number => cents / 100

const BudgetPanel = ({ incomeBand }: { incomeBand: IncomeBand | null }) => {
  const split = incomeBand ? budgetSplitForBand(incomeBand) : null
  if (!split) {
    return (
      <div>
        <p className="text-slate-700 dark:text-gray-300">
          See an approximate 50/30/20 split for your month.{' '}
          <Link to="/dashboard/learn#about-you" className="text-emerald-700 dark:text-emerald-400 underline">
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
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis tickFormatter={(value: number) => formatCurrency(value)} width={80} />
            <Tooltip formatter={(value) => formatCurrency(Number(value))} />
            <Bar dataKey="dollars" fill="#22c55e" />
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
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="year" />
            <YAxis tickFormatter={(value: number) => formatCurrency(value)} width={80} />
            <Tooltip formatter={(value) => formatCurrency(Number(value))} />
            <Line type="monotone" dataKey="dollars" stroke="#22c55e" dot={false} />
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
