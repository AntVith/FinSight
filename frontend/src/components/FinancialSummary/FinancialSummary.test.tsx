import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { makeAccount, makeTransaction } from '../../test/fixtures'
import { FinancialSummary } from './FinancialSummary'

const ledger = [
  makeTransaction({ Amount: 100 }),
  makeTransaction({ Amount: 50 }),
  makeTransaction({ Amount: -400 }),
]

describe('FinancialSummary', () => {
  it('shows ledger totals when no accounts are available', () => {
    render(<FinancialSummary transactions={ledger} introductoryCaptionRibbon="Caption here" />)
    expect(screen.getByText('Caption here')).toBeInTheDocument()
    expect(screen.getByText('Total Money In').nextSibling).toHaveTextContent('$400.00')
    expect(screen.getByText('Total Money Out').nextSibling).toHaveTextContent('$150.00')
    expect(screen.getByText('Net').nextSibling).toHaveTextContent('$250.00')
    expect(screen.getByText('Net').nextSibling).toHaveClass('text-emerald-600')
    expect(screen.getByText('Transactions').nextSibling).toHaveTextContent('3')
  })

  it('marks a negative net in red', () => {
    render(<FinancialSummary transactions={[makeTransaction({ Amount: 80 })]} />)
    expect(screen.getByText('Net').nextSibling).toHaveClass('text-red-500')
    expect(screen.queryByText('Caption here')).not.toBeInTheDocument()
  })

  it('shows account-based positions when accounts exist', () => {
    render(
      <FinancialSummary
        transactions={ledger}
        accounts={[
          makeAccount({ type: 'depository', balance_available: 1000 }),
          makeAccount({ id: 2, type: 'depository', balance_available: null, balance_current: 200 }),
          makeAccount({ id: 3, type: 'depository', balance_available: null, balance_current: null }),
          makeAccount({ id: 4, type: 'credit', balance_current: 300 }),
          makeAccount({ id: 5, type: 'credit', balance_current: null }),
          makeAccount({ id: 6, type: 'investment', balance_current: 9999 }),
        ]}
      />
    )
    expect(screen.getByText('Cash available').nextSibling).toHaveTextContent('$1,200.00')
    expect(screen.getByText('Credit owed').nextSibling).toHaveTextContent('$300.00')
    expect(screen.getByText('Credit owed').nextSibling).toHaveClass('text-red-500')
    expect(screen.getByText('Net position').nextSibling).toHaveTextContent('$900.00')
  })

  it('handles zero credit and negative net position', () => {
    render(
      <FinancialSummary
        transactions={[]}
        accounts={[makeAccount({ balance_available: 10 }), makeAccount({ id: 2, type: 'credit', balance_current: 50 })]}
      />
    )
    expect(screen.getByText('Net position').nextSibling).toHaveClass('text-red-500')
  })

  it('does not flag zero credit owed', () => {
    render(<FinancialSummary transactions={[]} accounts={[makeAccount()]} />)
    expect(screen.getByText('Credit owed').nextSibling).not.toHaveClass('text-red-500')
  })
})
