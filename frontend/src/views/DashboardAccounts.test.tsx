import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { makeAccount } from '../test/fixtures'
import { makeOutletContext, renderWithOutletContext } from '../test/outlet'
import { DashboardAccounts } from './DashboardAccounts'

describe('DashboardAccounts', () => {
  it('shows an empty state with a link to connect', () => {
    renderWithOutletContext(<DashboardAccounts />, makeOutletContext())
    expect(screen.getByText('Link a bank to see your accounts')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Connect bank' })).toHaveAttribute('href', '/connect')
  })

  it('groups accounts by institution without a filter for a single type', () => {
    renderWithOutletContext(
      <DashboardAccounts />,
      makeOutletContext({
        accountsLedger: [
          makeAccount({ id: 1, name: 'Everyday', institution_name: 'Bank One' }),
          makeAccount({ id: 2, name: 'Rainy day', institution_name: 'Bank One' }),
          makeAccount({ id: 3, name: 'Other', institution_name: 'Bank Two' }),
        ],
      })
    )
    expect(screen.getByText('Bank One')).toBeInTheDocument()
    expect(screen.getByText('2 accounts')).toBeInTheDocument()
    expect(screen.getByText('1 account')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Filter by account type' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Link institution/ })).toHaveAttribute('href', '/connect')
  })

  it('filters by account type and clears the filter', async () => {
    const user = userEvent.setup()
    renderWithOutletContext(
      <DashboardAccounts />,
      makeOutletContext({
        accountsLedger: [
          makeAccount({ id: 1, name: 'Everyday', type: 'depository' }),
          makeAccount({ id: 2, name: 'Travel card', type: 'credit', subtype: 'credit card' }),
          makeAccount({ id: 3, name: 'Mystery', type: 'brokerage', subtype: '' }),
        ],
      })
    )
    const filterGroup = screen.getByRole('group', { name: 'Filter by account type' })
    expect(screen.getByText('brokerage')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Credit' }))
    expect(screen.getByText('Travel card')).toBeInTheDocument()
    expect(screen.queryByText('Everyday')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Credit' }))
    expect(screen.getByText('Everyday')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Depository' }))
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(filterGroup).toBeInTheDocument()
    expect(screen.getByText('Travel card')).toBeInTheDocument()
  })
})
