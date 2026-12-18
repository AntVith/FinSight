import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { OverviewKpis } from '../../types'
import { OverviewKpiStrip } from './OverviewKpiStrip'

const kpis: OverviewKpis = {
  cash: 12480,
  cashAccountCount: 2,
  spentThisMonth: 2846,
  projectedMonthEnd: 3600,
  leftInBudgets: 1154,
  budgetedLimitTotal: 4000,
  daysLeftInMonth: 18,
  overBudgetCount: 0,
  creditOwed: 1320,
  creditCardCount: 1,
}

describe('OverviewKpiStrip', () => {
  it('renders the four tiles with their captions', () => {
    render(<OverviewKpiStrip kpis={kpis} ledgerLoading={false} budgetsStatus="ready" />)
    expect(screen.getByText('$12,480')).toBeInTheDocument()
    expect(screen.getByText('2 accounts')).toBeInTheDocument()
    expect(screen.getByText('$3,600 on pace')).toBeInTheDocument()
    expect(screen.getByText('$1,154')).toBeInTheDocument()
    expect(screen.getByText('of $4,000, 18 days left')).toBeInTheDocument()
    expect(screen.getByText('1 card')).toBeInTheDocument()
  })

  it('turns left in budgets red with the over count only when a budget is over', () => {
    const { rerender } = render(<OverviewKpiStrip kpis={kpis} ledgerLoading={false} budgetsStatus="ready" />)
    expect(screen.getByText('$1,154').className).not.toContain('status-over')
    rerender(<OverviewKpiStrip kpis={{ ...kpis, overBudgetCount: 2, leftInBudgets: 312 }} ledgerLoading={false} budgetsStatus="ready" />)
    expect(screen.getByText('$312').className).toContain('status-over')
    expect(screen.getByText('2 categories over')).toBeInTheDocument()
  })

  it('handles no budgets, a failed request, loading budgets and a loading ledger', () => {
    const { rerender } = render(
      <OverviewKpiStrip kpis={{ ...kpis, leftInBudgets: null }} ledgerLoading={false} budgetsStatus="ready" />
    )
    expect(screen.getByText('Not set')).toBeInTheDocument()
    rerender(<OverviewKpiStrip kpis={kpis} ledgerLoading={false} budgetsStatus="error" />)
    expect(screen.getByText('Unavailable')).toBeInTheDocument()
    rerender(<OverviewKpiStrip kpis={kpis} ledgerLoading={false} budgetsStatus="loading" />)
    expect(screen.getByText('Loading budgets')).toBeInTheDocument()
    rerender(<OverviewKpiStrip kpis={kpis} ledgerLoading budgetsStatus="ready" />)
    expect(screen.getByRole('status', { name: 'Loading summary' })).toBeInTheDocument()
  })
})
