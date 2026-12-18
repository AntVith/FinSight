import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { BudgetLine, BudgetSummary } from '../types'
import { makeAccount, makeInsight, makeTransaction } from '../test/fixtures'
import { makeOutletContext, outletTree, renderWithOutletContext } from '../test/outlet'
import { server } from '../test/server'
import { DashboardOverview } from './DashboardOverview'

vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => ({ authenticatedUser: { id: 7, email: 'fake@example.com' } }),
}))

const API = 'http://api.test'

const budgetLine = (category: string, limit: number, spent: number, status: BudgetLine['status']): BudgetLine => ({
  category_primary: category,
  monthly_limit: limit,
  spent,
  remaining: limit - spent,
  percent_used: Math.round((spent / limit) * 100),
  projected_spend: spent,
  status,
})

const useBudgets = (lines: BudgetLine[] | 'error') =>
  server.use(
    http.get(`${API}/api/budgets`, () =>
      lines === 'error'
        ? HttpResponse.json({ error: 'x' }, { status: 500 })
        : HttpResponse.json({ month: '2026-12', unbudgeted_spent: 0, budgets: lines } satisfies BudgetSummary)
    )
  )

beforeEach(() => {
  useBudgets([])
  server.use(http.get(`${API}/api/insights/trends`, () => HttpResponse.json({ months: [] })))
})

const ledger = [
  makeTransaction({ ID: 1, Amount: 40, CategoryPrimary: 'FOOD_AND_DRINK' }),
  makeTransaction({ ID: 2, Amount: -900, CategoryPrimary: 'INCOME' }),
]

describe('DashboardOverview', () => {
  it('prompts to connect a bank when the ledger is empty, with no check-in card', () => {
    renderWithOutletContext(<DashboardOverview />, makeOutletContext())
    expect(screen.getByText('Connect an account to see your money here.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Connect an account' })).toHaveAttribute('href', '/connect')
    expect(screen.queryByRole('region', { name: 'Check-in' })).not.toBeInTheDocument()
  })

  it('shows the insight prompt when there are no insights yet', async () => {
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({ transactionsLedger: ledger, accountsLedger: [makeAccount()] })
    )
    expect(await screen.findByText('Left in budgets')).toBeInTheDocument()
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

  it('renders the cards in order: check-in, KPIs, net worth, budgets, spending, insights', async () => {
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({ transactionsLedger: ledger, accountsLedger: [makeAccount()] })
    )
    const headings = await screen.findAllByRole('heading', { level: 2 })
    const names = headings.map((heading) => heading.textContent)
    expect(names.indexOf('Check-in')).toBeLessThan(names.indexOf('Net worth'))
    expect(names.indexOf('Net worth')).toBeLessThan(names.indexOf('Budgets'))
    expect(names.indexOf('Budgets')).toBeLessThan(names.indexOf('Spending by month'))
    expect(document.getElementById('insights')).toBeInTheDocument()
  })

  it('shows the over-budget row inside the check-in card and the red KPI, with a first-visit sentence', async () => {
    useBudgets([budgetLine('ENTERTAINMENT', 100, 112, 'over')])
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({ transactionsLedger: ledger, accountsLedger: [makeAccount()] })
    )
    const alertRow = await screen.findByRole('group', { name: 'Budget alert' })
    expect(alertRow).toHaveTextContent('Entertainment is $12 over its $100 budget.')
    expect(screen.getByRole('region', { name: 'Check-in' })).toContainElement(alertRow)
    expect(screen.getByText('Today')).toBeInTheDocument()
    expect(screen.getByText(/1 budget is over/)).toBeInTheDocument()
    expect(screen.getByText('1 category over')).toBeInTheDocument()
  })

  it('shows no alert row and no all-clear when the budgets request fails, but the rest renders', async () => {
    useBudgets('error')
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({ transactionsLedger: ledger, accountsLedger: [makeAccount()] })
    )
    expect(await screen.findByText('Could not load your budgets.')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Budget alert' })).not.toBeInTheDocument()
    expect(screen.queryByText(/on track/)).not.toBeInTheDocument()
    expect(screen.getByText('Unavailable')).toBeInTheDocument()
    expect(screen.getByText('Net worth')).toBeInTheDocument()
  })

  it('retries budgets and then shows the alert row', async () => {
    useBudgets('error')
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({ transactionsLedger: ledger, accountsLedger: [makeAccount()] })
    )
    await screen.findByText('Could not load your budgets.')
    useBudgets([budgetLine('ENTERTAINMENT', 100, 112, 'over')])
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('group', { name: 'Budget alert' })).toBeInTheDocument()
  })

  it('writes only the visit timestamps to storage', async () => {
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({ transactionsLedger: ledger, accountsLedger: [makeAccount()] })
    )
    await screen.findByText('Left in budgets')
    await waitFor(() => expect(window.localStorage.getItem('finsight.visit.7')).not.toBeNull())
    expect(Object.keys(window.localStorage)).toEqual(['finsight.visit.7'])
    expect(window.localStorage.getItem('finsight.visit.7')).not.toContain('fake@example.com')
  })

  it('keeps transfers and loan payments out of the AI category ribbon', async () => {
    renderWithOutletContext(
      <DashboardOverview />,
      makeOutletContext({
        transactionsLedger: ledger,
        insightRendered: makeInsight({
          TopCategories: [
            { category: 'LOAN_PAYMENTS', total_amount: 400, count: 1 },
            { category: 'TRANSFER_OUT', total_amount: 300, count: 1 },
            { category: 'TRAVEL', total_amount: 75, count: 2 },
          ],
        }),
      })
    )
    const breakdown = await screen.findByRole('list', { name: 'Category breakdown' })
    expect(breakdown).toHaveTextContent('Travel')
    expect(breakdown).not.toHaveTextContent('Loan Payments')
    expect(breakdown).not.toHaveTextContent('Transfer Out')
  })

  it('drops the alert row while budgets refetch after Update data', async () => {
    useBudgets([budgetLine('ENTERTAINMENT', 100, 112, 'over')])
    const context = makeOutletContext({ transactionsLedger: ledger, accountsLedger: [makeAccount()] })
    const { rerender } = renderWithOutletContext(<DashboardOverview />, context)
    expect(await screen.findByRole('group', { name: 'Budget alert' })).toBeInTheDocument()

    let releaseBudgets: () => void = () => {}
    const gate = new Promise<void>((resolve) => {
      releaseBudgets = resolve
    })
    server.use(
      http.get(`${API}/api/budgets`, async () => {
        await gate
        return HttpResponse.json({ month: '2026-12', unbudgeted_spent: 0, budgets: [] })
      })
    )
    rerender(outletTree(<DashboardOverview />, { ...context, lastSyncedAt: new Date('2026-12-18T10:00:00') }))
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Budget alert' })).not.toBeInTheDocument())
    releaseBudgets()
    await screen.findByText('Not set')
    expect(screen.queryByRole('group', { name: 'Budget alert' })).not.toBeInTheDocument()
  })
})
