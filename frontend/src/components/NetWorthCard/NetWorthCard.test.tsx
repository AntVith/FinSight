import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { makeAccount, makeTransaction } from '../../test/fixtures'
import { NetWorthCard } from './NetWorthCard'

const NOW = new Date(2026, 11, 18, 12)
const accounts = [makeAccount({ id: 1, type: 'depository', balance_current: 5000, balance_available: 5000 })]
const longHistory = [
  makeTransaction({ ID: 1, AccountID: 1, Amount: -400, Date: '2026-12-10' }),
  makeTransaction({ ID: 2, AccountID: 1, Amount: 100, Date: '2026-09-02' }),
  makeTransaction({ ID: 3, AccountID: 1, Amount: 50, Date: '2026-05-02' }),
]

describe('NetWorthCard', () => {
  it('shows the value, delta, Estimated pill and footnote with 6M selected by default', () => {
    render(<NetWorthCard accounts={accounts} transactions={longHistory} now={NOW} loading={false} />)
    expect(screen.getByText('$5,000')).toBeInTheDocument()
    expect(screen.getByText('Estimated')).toBeInTheDocument()
    expect(screen.getByText(/Investment price changes and loan interest are not included/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '6M' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/over 6 months/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Net worth over 6 months: from .* to \$5,000, estimated/ })).toBeInTheDocument()
  })

  it('changes range and wording with the keyboard-operable segmented control', async () => {
    render(<NetWorthCard accounts={accounts} transactions={longHistory} now={NOW} loading={false} />)
    const threeMonths = screen.getByRole('button', { name: '3M' })
    threeMonths.focus()
    await userEvent.keyboard('{Enter}')
    expect(threeMonths).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/over 3 months/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '1Y' }))
    expect(screen.getByText(/over year/)).toBeInTheDocument()
  })

  it('says there is not enough history instead of drawing a line', () => {
    render(
      <NetWorthCard
        accounts={accounts}
        transactions={[makeTransaction({ AccountID: 1, Amount: 20, Date: '2026-12-15' })]}
        now={NOW}
        loading={false}
      />
    )
    expect(screen.getByText('$5,000')).toBeInTheDocument()
    expect(screen.getByText('Not enough history yet')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('shows a loading status', () => {
    render(<NetWorthCard accounts={[]} transactions={[]} now={NOW} loading />)
    expect(screen.getByRole('status', { name: 'Loading net worth' })).toBeInTheDocument()
  })

  it('words a decline in plain text', () => {
    const declining = [
      makeTransaction({ ID: 1, AccountID: 1, Amount: 900, Date: '2026-10-10' }),
      makeTransaction({ ID: 2, AccountID: 1, Amount: -100, Date: '2026-06-02' }),
    ]
    render(<NetWorthCard accounts={accounts} transactions={declining} now={NOW} loading={false} />)
    expect(screen.getByText('down $900 over 6 months')).toBeInTheDocument()
  })
})
