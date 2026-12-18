import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  landingAccountGroups,
  landingNetWorthSummary,
  summarizeLandingAccounts,
} from '../../data/landingMock'
import { LandingAccountsFlow } from './LandingAccountsFlow'

describe('landing sample account math', () => {
  it('computes group totals and net worth from the account list', () => {
    expect(landingNetWorthSummary.groupTotals).toEqual({
      cash: 12480,
      investments: 57950,
      credit: 1320,
      loans: 20900,
    })
    expect(landingNetWorthSummary.owned).toBe(70430)
    expect(landingNetWorthSummary.owed).toBe(22220)
    expect(landingNetWorthSummary.netWorth).toBe(12480 + 57950 - 1320 - 20900)
    expect(landingNetWorthSummary.netWorth).toBe(48210)
  })

  it('lists seven sample accounts in four groups', () => {
    expect(landingAccountGroups.map((group) => group.label)).toEqual([
      'Cash',
      'Investments',
      'Credit',
      'Loans',
    ])
    expect(landingAccountGroups.flatMap((group) => group.accounts)).toHaveLength(7)
  })

  it('treats liabilities as subtractions', () => {
    const summary = summarizeLandingAccounts([
      { id: 'cash', label: 'Cash', kind: 'asset', accounts: [{ name: 'A', balance: 100 }] },
      { id: 'loans', label: 'Loans', kind: 'liability', accounts: [{ name: 'B', balance: 40 }] },
    ])
    expect(summary.netWorth).toBe(60)
  })
})

describe('LandingAccountsFlow', () => {
  it('renders as one labeled image with the card figures', () => {
    render(<LandingAccountsFlow />)
    const visual = screen.getByRole('img', { name: /flow into one FinSight view/ })
    for (const text of [
      'Cash',
      'Investments',
      'Credit',
      'Loans',
      'Checking',
      '$8,240',
      'Savings',
      '$4,240',
      'Brokerage',
      '$24,750',
      '401(k)',
      '$33,200',
      'Credit card',
      'Student loan',
      '$14,600',
      'Auto loan',
      '$6,300',
      'Net worth',
      '$48,210',
      '+$3,140',
      '$70,430',
      '$22,220',
      'Updated 9:41 AM',
      'Update data',
    ]) {
      expect(within(visual).getAllByText(text).length).toBeGreaterThan(0)
    }
  })

  it('keeps wires decorative and the Update data pill inert', () => {
    const { container } = render(<LandingAccountsFlow />)
    const wires = container.querySelectorAll('svg[aria-hidden="true"]')
    expect(wires.length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('Update data').tagName).toBe('SPAN')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows the caption and fine print exactly, without banned wording', () => {
    const { container } = render(<LandingAccountsFlow />)
    expect(
      screen.getByText(
        'Cash, investments, credit, and loans from your linked accounts, in one net worth.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Net worth is what you own minus what you owe, from your latest balances. The history line is an estimate from transactions and leaves out investment price changes and loan interest.',
      ),
    ).toBeInTheDocument()
    const text = container.textContent ?? ''
    expect(text).not.toContain('\u2014')
    expect(text).not.toMatch(/automatic|real[- ]time|all your accounts/i)
  })
})
