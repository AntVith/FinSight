import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { makeAccount, makeTransaction } from '../test/fixtures'
import { makeOutletContext, renderWithOutletContext } from '../test/outlet'
import { DashboardTransactions } from './DashboardTransactions'

describe('DashboardTransactions', () => {
  it('renders the ledger from the outlet context', () => {
    renderWithOutletContext(
      <DashboardTransactions />,
      makeOutletContext({
        transactionsLedger: [makeTransaction({ Name: 'Corner Shop' })],
        accountsLedger: [makeAccount()],
      })
    )
    expect(screen.queryByRole('heading', { name: 'Transactions' })).not.toBeInTheDocument()
    expect(screen.getByText('Corner Shop')).toBeInTheDocument()
    expect(screen.getByText('Test Bank Test Checking')).toBeInTheDocument()
  })
})
