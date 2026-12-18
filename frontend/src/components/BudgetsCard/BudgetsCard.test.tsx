import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import type { BudgetLine, BudgetSummary } from '../../types'
import { BudgetsCard } from './BudgetsCard'

const NOW = new Date(2026, 5, 15)

const line = (overrides: Partial<BudgetLine>): BudgetLine => ({
  category_primary: 'FOOD_AND_DRINK',
  monthly_limit: 100,
  spent: 50,
  remaining: 50,
  percent_used: 50,
  projected_spend: 80,
  status: 'ok',
  ...overrides,
})

const renderCard = (props: Partial<React.ComponentProps<typeof BudgetsCard>>) =>
  render(
    <MemoryRouter>
      <BudgetsCard status="ready" summary={null} now={NOW} onRetry={() => {}} {...props} />
    </MemoryRouter>
  )

const summary: BudgetSummary = {
  month: '2026-06',
  unbudgeted_spent: 612,
  budgets: [
    line({ category_primary: 'TRANSPORTATION', monthly_limit: 200, spent: 96, percent_used: 48 }),
    line({ category_primary: 'ENTERTAINMENT', monthly_limit: 100, spent: 112, percent_used: 112, status: 'over' }),
    line({ category_primary: 'GENERAL_MERCHANDISE', monthly_limit: 260, spent: 228, percent_used: 88, projected_spend: 392, status: 'warning' }),
    line({ category_primary: 'RENT_AND_UTILITIES', monthly_limit: 600, spent: 412, percent_used: 69 }),
    line({ category_primary: 'TRAVEL', monthly_limit: 50, spent: 1, percent_used: 2 }),
  ],
}

describe('BudgetsCard', () => {
  it('summarizes, sorts over then warning then ok, and caps at four rows', () => {
    renderCard({ summary })
    expect(screen.getByText('$849')).toBeInTheDocument()
    expect(screen.getByText(/of \$1,210 used, 50% of the month gone/)).toBeInTheDocument()
    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(4)
    expect(within(rows[0]).getByText('Entertainment')).toBeInTheDocument()
    expect(within(rows[1]).getByText('General Merchandise')).toBeInTheDocument()
    expect(within(rows[2]).getByText('Rent And Utilities')).toBeInTheDocument()
    expect(screen.getByText('and 1 more in Manage budgets')).toBeInTheDocument()
  })

  it('labels every status with text and shows the projection on warning lines', () => {
    renderCard({ summary })
    expect(screen.getByText('Over by $12')).toBeInTheDocument()
    expect(screen.getByText('On pace to go over')).toBeInTheDocument()
    expect(screen.getByText('Projected $392 by month end')).toBeInTheDocument()
    expect(screen.getAllByText('On track').length).toBeGreaterThan(0)
  })

  it('shows cents on the chip for an overage under one dollar, never "$0"', () => {
    renderCard({
      summary: {
        month: '2026-06',
        unbudgeted_spent: 0,
        budgets: [line({ category_primary: 'TRAVEL', monthly_limit: 100, spent: 100.3, percent_used: 100, status: 'over' })],
      },
    })
    expect(screen.getByText('Over by $0.30')).toBeInTheDocument()
    expect(screen.queryByText(/Over by \$0$/)).not.toBeInTheDocument()
  })

  it('shows the unbudgeted total and a Manage budgets link', () => {
    renderCard({ summary })
    expect(screen.getByText('Not in a budget')).toBeInTheDocument()
    expect(screen.getByText('$612 this month')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Manage budgets' })).toHaveAttribute('href', '/dashboard/budgets')
  })

  it('shows the empty state with a call to action', () => {
    renderCard({ summary: { month: '2026-06', unbudgeted_spent: 0, budgets: [] } })
    expect(screen.getByText('Set a monthly limit to see how you are pacing.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Set a budget' })).toHaveAttribute('href', '/dashboard/budgets')
  })

  it('shows loading, and an error with retry', async () => {
    const onRetry = vi.fn()
    const { unmount } = renderCard({ status: 'loading' })
    expect(screen.getByRole('status', { name: 'Loading budgets' })).toBeInTheDocument()
    unmount()
    renderCard({ status: 'error', onRetry })
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load your budgets.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
