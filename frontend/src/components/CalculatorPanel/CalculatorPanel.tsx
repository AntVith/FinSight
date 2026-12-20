import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { useTheme } from '../../context/ThemeContext'
import type { IncomeBand } from '../../types'
import { simulatePayoff } from '../../utils/debtPayoff'
import type { DebtInput, PayoffPlan } from '../../utils/debtPayoff'
import { formatCurrency } from '../../utils/formatters'
import {
  DEFAULT_MONTHLY_CONTRIBUTION_CENTS,
  budgetSplitForBand,
  compoundGrowth,
} from '../../utils/learnCalculators'

interface Props {
  kind: 'budget' | 'growth' | 'payoff'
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

const SAMPLE_DEBTS: DebtInput[] = [
  { name: 'Card A', balanceCents: 200_000, aprPercent: 24, minPaymentCents: 5_000 },
  { name: 'Card B', balanceCents: 80_000, aprPercent: 18, minPaymentCents: 2_500 },
  { name: 'Loan C', balanceCents: 500_000, aprPercent: 6, minPaymentCents: 10_000 },
]
const SAMPLE_MINIMUMS_CENTS = SAMPLE_DEBTS.reduce((sum, debt) => sum + debt.minPaymentCents, 0)
const DEFAULT_PAYOFF_BUDGET_DOLLARS = 400

type BudgetParse = { ok: true; cents: number } | { ok: false; message: string }

/** Accepts only whole positive dollar amounts; anything else gets a plain message. */
const parsePayoffBudget = (raw: string): BudgetParse => {
  const text = raw.trim()
  if (!/^\d+$/.test(text) || Number(text) <= 0) {
    return { ok: false, message: 'Enter a whole dollar amount greater than zero.' }
  }
  const cents = Number(text) * 100
  if (cents < SAMPLE_MINIMUMS_CENTS) {
    return { ok: false, message: `The budget must cover the minimum payments, ${formatCurrency(centsToDollars(SAMPLE_MINIMUMS_CENTS))} a month.` }
  }
  return { ok: true, cents }
}

const monthsLabel = (plan: PayoffPlan): string => `${plan.months.length} months`

const PayoffPanel = () => {
  const colors = chartColors(useTheme().isDark)
  const [budgetText, setBudgetText] = useState(String(DEFAULT_PAYOFF_BUDGET_DOLLARS))
  const parsed = parsePayoffBudget(budgetText)
  const avalanche = parsed.ok ? simulatePayoff(SAMPLE_DEBTS, parsed.cents, 'avalanche') : null
  const snowball = parsed.ok ? simulatePayoff(SAMPLE_DEBTS, parsed.cents, 'snowball') : null
  const plansReady = avalanche !== null && snowball !== null
  const errorMessage = !parsed.ok
    ? parsed.message
    : !plansReady
      ? 'These debts are not paid off within 50 years at that budget. Try a larger amount.'
      : null
  const rows = plansReady
    ? Array.from({ length: Math.max(avalanche.months.length, snowball.months.length) + 1 }, (_, month) => {
        const total = (plan: PayoffPlan) =>
          month === 0
            ? SAMPLE_DEBTS.reduce((sum, debt) => sum + debt.balanceCents, 0)
            : (plan.months[month - 1]?.balancesCents.reduce((sum, balance) => sum + balance, 0) ?? 0)
        return { month, avalanche: centsToDollars(total(avalanche)), snowball: centsToDollars(total(snowball)) }
      })
    : []
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-gray-400">
        Sample debts only, not your data: Card A {formatCurrency(2000)} at 24%, Card B {formatCurrency(800)} at 18%, Loan C{' '}
        {formatCurrency(5000)} at 6%. Interest is approximate.
      </p>
      <div>
        <label htmlFor="payoff-budget" className="block text-sm font-medium text-slate-800 dark:text-gray-200">
          Monthly amount for all three debts, in dollars
        </label>
        <input
          id="payoff-budget"
          type="text"
          inputMode="numeric"
          value={budgetText}
          onChange={(event) => setBudgetText(event.target.value)}
          aria-invalid={errorMessage !== null}
          aria-describedby={errorMessage ? 'payoff-budget-error' : undefined}
          className="mt-1 min-h-11 w-40 rounded-md border border-slate-300 bg-white px-3 text-slate-900 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
        />
        {errorMessage && (
          <p id="payoff-budget-error" role="alert" className="mt-1 text-sm text-amber-900 dark:text-amber-200">
            {errorMessage}
          </p>
        )}
      </div>
      {plansReady && (
        <>
          <div className="h-48" role="img" aria-label="Total debt remaining by month, avalanche compared with snowball">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows}>
                <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
                <XAxis dataKey="month" stroke={colors.axis} tick={{ fill: colors.axis }} />
                <YAxis tickFormatter={(value: number) => formatCurrency(value)} width={80} stroke={colors.axis} tick={{ fill: colors.axis }} />
                <Tooltip formatter={(value) => formatCurrency(Number(value))} contentStyle={colors.tooltip} />
                <Line type="monotone" dataKey="avalanche" name="Avalanche" stroke={colors.series} dot={false} />
                <Line type="monotone" dataKey="snowball" name="Snowball" stroke={colors.axis} strokeDasharray="5 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <ul className="text-sm text-slate-700 dark:text-gray-300">
            <li>
              Avalanche (highest rate first): {monthsLabel(avalanche)}, about {formatCurrency(centsToDollars(avalanche.totalInterestCents))} interest. Order: {avalanche.payoffOrder.join(', ')}.
            </li>
            <li>
              Snowball (smallest balance first): {monthsLabel(snowball)}, about {formatCurrency(centsToDollars(snowball.totalInterestCents))} interest. Order: {snowball.payoffOrder.join(', ')}.
            </li>
          </ul>
        </>
      )}
    </div>
  )
}

const PANEL_TITLE: Record<Props['kind'], string> = {
  budget: 'Your 50/30/20 estimate',
  growth: 'Sample growth',
  payoff: 'Debt payoff order',
}

/** CalculatorPanel shows a small chart from local math; it never reads financial data. */
export const CalculatorPanel = ({ kind, incomeBand }: Props) => (
  <section aria-label="Calculator" className="rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-gray-900 p-4">
    <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">
      {PANEL_TITLE[kind]}
    </h2>
    {kind === 'budget' && <BudgetPanel incomeBand={incomeBand} />}
    {kind === 'growth' && <GrowthPanel />}
    {kind === 'payoff' && <PayoffPanel />}
  </section>
)
