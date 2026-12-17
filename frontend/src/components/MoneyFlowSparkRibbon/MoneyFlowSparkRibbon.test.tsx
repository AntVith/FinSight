import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { makeTransaction } from '../../test/fixtures'
import { MoneyFlowSparkRibbon } from './MoneyFlowSparkRibbon'

describe('MoneyFlowSparkRibbon', () => {
  it.each([null, undefined, [], [makeTransaction({ Amount: 0 })]])('renders nothing for %j', (ledger) => {
    const { container } = render(<MoneyFlowSparkRibbon transactions={ledger} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('summarises inflows, outflows and retention', () => {
    render(
      <MoneyFlowSparkRibbon
        transactions={[
          makeTransaction({ Amount: -1000 }),
          makeTransaction({ Amount: 250 }),
          makeTransaction({ Amount: 250 }),
        ]}
      />
    )
    expect(screen.getByText('+$1,000.00')).toBeInTheDocument()
    expect(screen.getByText('-$500.00')).toBeInTheDocument()
    expect(screen.getByText(/1 deposit$/)).toBeInTheDocument()
    expect(screen.getByText(/2 charges$/)).toBeInTheDocument()
    expect(screen.getByText('50% of inflows held')).toBeInTheDocument()
    expect(screen.getByText('+$500.00')).toBeInTheDocument()
  })

  it('handles outflow only, with plural deposits and a negative net', () => {
    render(<MoneyFlowSparkRibbon transactions={[makeTransaction({ Amount: 100 })]} />)
    expect(screen.getByText(/0 deposits$/)).toBeInTheDocument()
    expect(screen.getByText(/1 charge$/)).toBeInTheDocument()
    expect(screen.queryByText(/of inflows held/)).not.toBeInTheDocument()
    expect(screen.getByText('$100.00', { selector: 'span.text-xl' })).toHaveClass('text-rose-600')
  })

  it('clamps retention at zero when spending exceeds income', () => {
    render(
      <MoneyFlowSparkRibbon transactions={[makeTransaction({ Amount: -10 }), makeTransaction({ Amount: 90 })]} />
    )
    expect(screen.getByText('0% of inflows held')).toBeInTheDocument()
  })
})
