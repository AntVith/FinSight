import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import type { BudgetLine, BudgetSummary } from '../../types'
import { buildCheckIn, buildOverBudgetAlert } from '../../utils/checkIn'
import { CheckInCard } from './CheckInCard'

const line = (category: string, limit: number, spent: number): BudgetLine => ({
  category_primary: category,
  monthly_limit: limit,
  spent,
  remaining: limit - spent,
  percent_used: (spent / limit) * 100,
  projected_spend: spent,
  status: spent > limit ? 'over' : 'ok',
})

const summaryOf = (lines: BudgetLine[]): BudgetSummary => ({ month: '2026-12', unbudgeted_spent: 0, budgets: lines })

const NOW = new Date(2026, 11, 18, 12)
const parts = (budgets: BudgetSummary | null, baseline: Date | null) =>
  buildCheckIn({ now: NOW, baseline, transactions: [], budgets, netWorthDelta: null, netWorthCurrent: null })

const renderCard = (props: Partial<React.ComponentProps<typeof CheckInCard>> = {}) =>
  render(
    <MemoryRouter>
      <CheckInCard state="ready" checkIn={parts(null, new Date(2026, 11, 11))} alert={null} onRetry={() => {}} {...props} />
    </MemoryRouter>
  )

describe('CheckInCard', () => {
  it('shows the label pill and the sentence', () => {
    renderCard()
    expect(screen.getByText('Since Dec 11')).toBeInTheDocument()
    expect(screen.getByText(/You have no new spending/)).toBeInTheDocument()
  })

  it('shows Today and the first-visit sentence with a one-over budget clause, and the same clause on a return visit', () => {
    const budgets = summaryOf([line('ENTERTAINMENT', 100, 112)])
    const { unmount } = renderCard({ checkIn: parts(budgets, null), alert: buildOverBudgetAlert(budgets) })
    expect(screen.getByText('Today')).toBeInTheDocument()
    expect(screen.getByText(/1 budget is over/)).toBeInTheDocument()
    unmount()
    renderCard({ checkIn: parts(budgets, new Date(2026, 11, 11)), alert: buildOverBudgetAlert(budgets) })
    expect(screen.getByText(/Entertainment is over its limit/)).toBeInTheDocument()
  })

  it('toggles the details with aria-expanded and offers an insights link', async () => {
    renderCard()
    const toggle = screen.getByRole('button', { name: /Details/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('heading', { name: 'Net worth' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See insights below' })).toHaveAttribute('href', '#insights')
  })

  it('renders a loading status and an error with Try again', async () => {
    const onRetry = vi.fn()
    const { unmount } = renderCard({ state: 'loading', checkIn: null })
    expect(screen.getByRole('status', { name: 'Loading your check-in' })).toBeInTheDocument()
    unmount()
    renderCard({ state: 'error', checkIn: null, onRetry })
    expect(screen.getByRole('alert')).toHaveTextContent('We could not load your check-in.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('shows one over budget in the same card with a link to budgets and no dismiss control', () => {
    const alert = buildOverBudgetAlert(summaryOf([line('ENTERTAINMENT', 100, 112)]))
    renderCard({ alert })
    const row = screen.getByRole('group', { name: 'Budget alert' })
    expect(row).toHaveTextContent('Over budget')
    expect(row).toHaveTextContent('Entertainment is $12 over its $100 budget.')
    expect(screen.getByRole('link', { name: /View budgets/ })).toHaveAttribute('href', '/dashboard/budgets')
    expect(screen.queryByRole('button', { name: /show|hide|dismiss|close/i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('region')).toHaveLength(1)
  })

  it('summarizes several over budgets with a Show and Hide list', async () => {
    const alert = buildOverBudgetAlert(
      summaryOf([line('A', 100, 112), line('B', 100, 140), line('C', 100, 105), line('D', 100, 101), line('E', 100, 150), line('F', 100, 120), line('G', 100, 130)])
    )
    renderCard({ alert })
    expect(screen.getByText(/7 budgets/)).toBeInTheDocument()
    const toggle = screen.getByRole('button', { name: 'Show' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('and 2 more')).not.toBeInTheDocument()
    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Hide' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('and 2 more')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
  })

  it('still shows the alert row while the sentence is loading or failed', () => {
    const alert = buildOverBudgetAlert(summaryOf([line('ENTERTAINMENT', 100, 112)]))
    const { unmount } = renderCard({ state: 'loading', checkIn: null, alert })
    expect(screen.getByRole('group', { name: 'Budget alert' })).toBeInTheDocument()
    unmount()
    renderCard({ state: 'error', checkIn: null, alert })
    expect(screen.getByRole('group', { name: 'Budget alert' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('We could not load your check-in.')
  })

  it('renders no alert row without an alert', () => {
    renderCard()
    expect(screen.queryByRole('group', { name: 'Budget alert' })).not.toBeInTheDocument()
  })
})
