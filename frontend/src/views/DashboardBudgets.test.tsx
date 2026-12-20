import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { BudgetSummary } from '../types'
import { DashboardBudgets } from './DashboardBudgets'

const apiMocks = vi.hoisted(() => ({
  fetchBudgets: vi.fn(),
  saveBudget: vi.fn(),
  removeBudget: vi.fn(),
}))

vi.mock('../api/client', () => apiMocks)

const fakeSummary: BudgetSummary = { month: '2026-12', unbudgeted_spent: 120, budgets: [] }
const helperText = 'Latest month: nothing newer to show.'

describe('DashboardBudgets month switcher', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'))
    apiMocks.fetchBudgets.mockReset()
    apiMocks.fetchBudgets.mockResolvedValue(fakeSummary)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders labelled buttons with visible words and the current month', async () => {
    render(<DashboardBudgets />)
    expect(await screen.findByText('December 2026')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous month' })).toHaveTextContent('Previous')
    expect(screen.getByRole('button', { name: 'Next month' })).toHaveTextContent('Next')
    expect(screen.getByText('December 2026')).toHaveAttribute('aria-live', 'polite')
  })

  it('marks Next aria-disabled with helper text on the latest month', async () => {
    render(<DashboardBudgets />)
    const nextButton = await screen.findByRole('button', { name: 'Next month' })
    expect(nextButton).toHaveAttribute('aria-disabled', 'true')
    expect(nextButton).not.toBeDisabled()
    const helper = screen.getByText(helperText)
    expect(nextButton).toHaveAttribute('aria-describedby', helper.id)
  })

  it('does not refetch or move when disabled Next is clicked', async () => {
    const user = userEvent.setup()
    render(<DashboardBudgets />)
    await screen.findByText('Unbudgeted spend: $120.00')
    const callCount = apiMocks.fetchBudgets.mock.calls.length
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(apiMocks.fetchBudgets).toHaveBeenCalledTimes(callCount)
    expect(screen.getByText('December 2026')).toBeInTheDocument()
  })

  it('navigates to the previous month and enables Next', async () => {
    const user = userEvent.setup()
    render(<DashboardBudgets />)
    await screen.findByText('Unbudgeted spend: $120.00')
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(await screen.findByText('November 2026')).toBeInTheDocument()
    await waitFor(() => expect(apiMocks.fetchBudgets).toHaveBeenLastCalledWith('2026-11'))
    const nextButton = screen.getByRole('button', { name: 'Next month' })
    expect(nextButton).toHaveAttribute('aria-disabled', 'false')
    expect(nextButton).not.toHaveAttribute('aria-describedby')
    expect(screen.queryByText(helperText)).not.toBeInTheDocument()
    await user.click(nextButton)
    expect(await screen.findByText('December 2026')).toBeInTheDocument()
    expect(screen.getByText(helperText)).toBeInTheDocument()
  })

  it('shows the loading state before data arrives', () => {
    apiMocks.fetchBudgets.mockReturnValue(new Promise(() => {}))
    render(<DashboardBudgets />)
    expect(screen.getByText('Loading budgets…')).toBeInTheDocument()
  })

  it('shows the error state when loading fails', async () => {
    apiMocks.fetchBudgets.mockRejectedValue(new Error('fail'))
    render(<DashboardBudgets />)
    expect(await screen.findByText('Could not load your budgets.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})
