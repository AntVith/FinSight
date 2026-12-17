import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { makeAccount } from '../../test/fixtures'
import { AccountCard } from './AccountCard'

describe('AccountCard', () => {
  it('shows name, mask, official name, subtype badge and available balance', () => {
    render(<AccountCard account={makeAccount()} />)
    expect(screen.getByText('Test Checking')).toBeInTheDocument()
    expect(screen.getByText('••••0000')).toBeInTheDocument()
    expect(screen.getByText('Test Checking Account')).toBeInTheDocument()
    expect(screen.getByText('Checking')).toBeInTheDocument()
    expect(screen.getByText('$90.00')).toBeInTheDocument()
    expect(screen.getByText('Available')).toBeInTheDocument()
  })

  it('shows the current balance for credit accounts', () => {
    render(
      <AccountCard
        account={makeAccount({ type: 'credit', subtype: 'credit card', balance_current: 250, balance_available: 750 })}
      />
    )
    expect(screen.getByText('Credit card')).toBeInTheDocument()
    expect(screen.getByText('$250.00')).toBeInTheDocument()
    expect(screen.getByText('Current balance')).toBeInTheDocument()
  })

  it('falls back to the current balance, and to dashes when both are missing', () => {
    const { rerender } = render(
      <AccountCard account={makeAccount({ balance_available: null, balance_current: 33 })} />
    )
    expect(screen.getByText('$33.00')).toBeInTheDocument()

    rerender(<AccountCard account={makeAccount({ balance_available: null, balance_current: null })} />)
    expect(screen.getByText('--')).toBeInTheDocument()
  })

  it('omits mask and duplicate official name', () => {
    render(<AccountCard account={makeAccount({ mask: '', official_name: 'Test Checking' })} />)
    expect(screen.queryByText(/••••/)).not.toBeInTheDocument()
    expect(screen.getAllByText('Test Checking')).toHaveLength(1)
  })

  it.each([
    ['savings', 'depository', 'Savings'],
    ['', 'investment', 'Investment'],
    ['', 'loan', 'Loan'],
    ['money market', 'depository', 'Money market'],
    ['', 'other', 'Other'],
  ])('labels subtype %j of type %s as %s', (subtype, type, label) => {
    render(<AccountCard account={makeAccount({ subtype, type })} />)
    expect(screen.getByText(label)).toBeInTheDocument()
  })
})
