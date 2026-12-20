import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import * as client from '../../api/client'
import { LearnContext } from '../../context/LearnContext'
import { makeLearnValue } from '../../test/learn'
import type { Account, IncomeBand, InsightTrends } from '../../types'
import { YourNumbersPanel } from './YourNumbersPanel'

vi.mock('../../api/client')

const account = (type: string, balance: number | null): Account => ({
  id: 1, item_id: 1, institution_name: 'Test Bank', name: 'Acct', official_name: 'Acct', type,
  subtype: 'checking', mask: '0000', balance_current: balance, balance_available: balance, iso_currency_code: 'USD',
})

const trends = (rent: number, fun: number): InsightTrends => ({
  months: [
    { month: '2026-11', total: rent + fun, categories: [
      { category_primary: 'RENT_AND_UTILITIES', total: rent },
      { category_primary: 'ENTERTAINMENT', total: fun },
    ] },
  ],
})

const renderPanel = (band: IncomeBand | null) =>
  render(
    <MemoryRouter>
      <LearnContext.Provider
        value={makeLearnValue({ profile: { monthly_income_band: band, has_children: null, has_student_loans: null } })}
      >
        <YourNumbersPanel />
      </LearnContext.Provider>
    </MemoryRouter>,
  )

describe('YourNumbersPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('shows a loading state', () => {
    vi.mocked(client.fetchAccounts).mockReturnValue(new Promise(() => {}))
    vi.mocked(client.fetchInsightTrends).mockReturnValue(new Promise(() => {}))
    renderPanel('4k_6k')
    expect(screen.getByRole('status')).toHaveTextContent('Loading your numbers')
  })

  it('shows an error state', async () => {
    vi.mocked(client.fetchAccounts).mockRejectedValue(new Error('boom'))
    vi.mocked(client.fetchInsightTrends).mockRejectedValue(new Error('boom'))
    renderPanel('4k_6k')
    expect(await screen.findByRole('alert')).toHaveTextContent('could not load your numbers')
  })

  it('shows labeled sample figures and the income link without an income band', async () => {
    vi.mocked(client.fetchAccounts).mockResolvedValue([])
    vi.mocked(client.fetchInsightTrends).mockResolvedValue({ months: [] })
    renderPanel(null)
    expect(await screen.findByText('Sample figures, not your data')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add your income range to see your own targets' })).toHaveAttribute('href', '/dashboard/learn?tab=you#about-you')
  })

  it('asks to link an account, not to add income, when a band is set but no data exists', async () => {
    vi.mocked(client.fetchAccounts).mockResolvedValue([])
    vi.mocked(client.fetchInsightTrends).mockResolvedValue({ months: [] })
    renderPanel('4k_6k')
    expect(await screen.findByText('Sample figures, not your data')).toBeInTheDocument()
    expect(screen.getByText(/Link an account to see your own/)).toBeInTheDocument()
    expect(screen.queryByText(/add your income range/)).toBeNull()
    expect(screen.getByText(/Dining out counts as needs/)).toBeInTheDocument()
  })

  it('shows real figures and runway, calling only accounts and trends (a subset of the approved reads)', async () => {
    vi.mocked(client.fetchAccounts).mockResolvedValue([account('depository', 8000), account('credit', 500)])
    vi.mocked(client.fetchInsightTrends).mockResolvedValue(trends(2000, 2000))
    renderPanel('4k_6k')
    expect(await screen.findByText(/2\.0 months of average spending/)).toBeInTheDocument()
    expect(screen.queryByText('Sample figures, not your data')).toBeNull()
    expect(screen.getByText(/of \$2,500\.00/)).toBeInTheDocument()
    expect(screen.queryByText(/of about/)).toBeNull()
    expect(screen.getByText(/^Your average monthly spending compared with a 50\/30\/20 split\./)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Your numbers' })).toHaveClass('rounded-xl', 'shadow-sm', 'p-5')
    expect(screen.queryByRole('link', { name: /add your income/i })).toBeNull()
    expect(client.fetchAccounts).toHaveBeenCalledTimes(1)
    expect(client.fetchInsightTrends).toHaveBeenCalledTimes(1)
    expect(client.fetchBudgets).not.toHaveBeenCalled()
    expect(client.saveBudget).not.toHaveBeenCalled()
  })

  it('handles zero spend without dividing by zero', async () => {
    vi.mocked(client.fetchAccounts).mockResolvedValue([account('depository', 8000)])
    vi.mocked(client.fetchInsightTrends).mockResolvedValue(trends(0, 0))
    renderPanel('4k_6k')
    expect(await screen.findByText(/No spending recorded yet/)).toBeInTheDocument()
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull()
  })
})
