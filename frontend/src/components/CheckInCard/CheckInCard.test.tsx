import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import type { BudgetLine, BudgetSummary, CheckInParts } from '../../types'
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

  describe('details columns', () => {
    const baseParts: CheckInParts = {
      label: 'Since Dec 11',
      isFirstVisit: false,
      sentence: 'You spent $412.',
      spentAmount: 412,
      budgetStatus: 'ok',
      overCategories: [],
      warningCategories: [],
      netWorthDelta: 1240,
      netWorthCurrent: 48210,
    }
    const openDetails = async (overrides: Partial<CheckInParts>) => {
      renderCard({ checkIn: { ...baseParts, ...overrides } })
      await userEvent.click(screen.getByRole('button', { name: /Details/ }))
    }

    it('names the baseline date in the spending detail', async () => {
      await openDetails({})
      expect(screen.getByText('$412 of settled spending since Dec 11.')).toBeInTheDocument()
    })

    it('uses the month wording on a first visit and handles unavailable spending', async () => {
      await openDetails({ isFirstVisit: true, label: 'Today' })
      expect(screen.getByText('$412 spent so far this month, settled transactions only.')).toBeInTheDocument()
    })

    it('says spending is unavailable when it is null', async () => {
      await openDetails({ spentAmount: null })
      expect(screen.getByText('Spending is not available right now.')).toBeInTheDocument()
    })

    it('lists over and warning categories', async () => {
      await openDetails({
        budgetStatus: 'over',
        overCategories: ['Entertainment', 'Travel'],
        warningCategories: ['Food And Drink'],
      })
      expect(screen.getByText('Over: Entertainment, Travel. On pace to pass the limit: Food And Drink.')).toBeInTheDocument()
    })

    it('lists only warnings, says every budget is on track, and handles no budgets', async () => {
      const { unmount } = render(
        <MemoryRouter>
          <CheckInCard state="ready" checkIn={{ ...baseParts, budgetStatus: 'warning', warningCategories: ['Food And Drink'] }} alert={null} onRetry={() => {}} />
        </MemoryRouter>
      )
      await userEvent.click(screen.getByRole('button', { name: /Details/ }))
      expect(screen.getByText('On pace to pass the limit: Food And Drink.')).toBeInTheDocument()
      unmount()
      const ok = render(
        <MemoryRouter>
          <CheckInCard state="ready" checkIn={baseParts} alert={null} onRetry={() => {}} />
        </MemoryRouter>
      )
      await userEvent.click(screen.getByRole('button', { name: /Details/ }))
      expect(screen.getByText('Every budget is on track.')).toBeInTheDocument()
      ok.unmount()
      await openDetails({ budgetStatus: null })
      expect(screen.getByText('No budget information to compare.')).toBeInTheDocument()
    })

    it('words net worth up, down, unchanged and without history', async () => {
      const cases: [Partial<CheckInParts>, string][] = [
        [{ netWorthDelta: 1240 }, 'Up $1,240. Estimated from your accounts and transactions.'],
        [{ netWorthDelta: -180 }, 'Down $180. Estimated from your accounts and transactions.'],
        [{ netWorthDelta: 0 }, 'Unchanged. Estimated from your accounts and transactions.'],
        [{ netWorthDelta: null }, 'Not enough history to compare yet.'],
        [{ isFirstVisit: true, netWorthCurrent: 48210 }, '$48,210 today. Estimated from your accounts and transactions.'],
        [{ isFirstVisit: true, netWorthCurrent: null }, 'Net worth needs a linked account.'],
      ]
      for (const [overrides, expected] of cases) {
        const view = render(
          <MemoryRouter>
            <CheckInCard state="ready" checkIn={{ ...baseParts, ...overrides }} alert={null} onRetry={() => {}} />
          </MemoryRouter>
        )
        await userEvent.click(screen.getByRole('button', { name: /Details/ }))
        expect(screen.getByText(expected)).toBeInTheDocument()
        view.unmount()
      }
    })
  })
})
