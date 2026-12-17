import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { makeAccount, makeInsight, makeTransaction } from '../test/fixtures'
import { makeOutletContext, renderWithOutletContext } from '../test/outlet'
import { DashboardOverview } from './DashboardOverview'

const ledger = [
  makeTransaction({ ID: 1, Amount: 40, CategoryPrimary: 'FOOD_AND_DRINK' }),
  makeTransaction({ ID: 2, Amount: -900, CategoryPrimary: 'INCOME' }),
]

describe('DashboardOverview', () => {
  it('prompts to connect a bank when the ledger is empty', () => {
    renderWithOutletContext(<DashboardOverview />, makeOutletContext())
    expect(screen.getByText('Connect a bank to see your dashboard')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Connect bank' })).toHaveAttribute('href', '/connect')
  })

  it('shows the insight prompt when there are no insights yet', () => {
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({ transactionsLedger: ledger, accountsLedger: [makeAccount()] })
    )
    expect(screen.getByText('Summary')).toBeInTheDocument()
    expect(screen.getByText(/No insights yet/)).toBeInTheDocument()
    expect(screen.getByText('Spending by Category')).toBeInTheDocument()
    expect(screen.queryByText(/As of/)).not.toBeInTheDocument()
  })

  it('shows the skeleton while insights are first generated', () => {
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({ transactionsLedger: ledger, insightsRefreshBusy: true })
    )
    expect(screen.getByText('Refreshing AI insights…')).toBeInTheDocument()
  })

  it('renders the insight card and last sync time', async () => {
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({
        transactionsLedger: ledger,
        insightRendered: makeInsight({
          TopCategories: [
            { category: 'INCOME', total_amount: 500, count: 1 },
            { category: 'TRANSFER_IN', total_amount: 50, count: 1 },
            { category: 'ZERO', total_amount: 0, count: 1 },
            { category: 'TRAVEL', total_amount: 75, count: 2 },
          ],
        }),
        lastSyncedAt: new Date('2025-03-04T15:30:00'),
      })
    )
    expect(await screen.findByText('Fake summary of spending.')).toBeInTheDocument()
    expect(screen.getByText(/As of/)).toBeInTheDocument()
    const breakdown = screen.getByRole('list', { name: 'Category breakdown' })
    expect(breakdown).toHaveTextContent('Travel')
    expect(breakdown).not.toHaveTextContent('Income')
  })

  it('shows a refresh banner over an existing insight', async () => {
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({ transactionsLedger: ledger, insightRendered: makeInsight(), insightsRefreshBusy: true })
    )
    expect(await screen.findByText('Fake summary of spending.')).toBeInTheDocument()
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0)
  })

  it('hides the chart column when nothing is spendable', () => {
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({ transactionsLedger: [makeTransaction({ Amount: -50, CategoryPrimary: 'INCOME' })] })
    )
    expect(screen.queryByText('Spending by Category')).not.toBeInTheDocument()
  })
})
