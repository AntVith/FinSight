import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeTransaction } from '../../test/fixtures'
import { TopMerchantsBreakdown } from './TopMerchantsBreakdown'

describe('TopMerchantsBreakdown', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2025-06-30T00:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([null, undefined, []])('renders nothing for %j', (ledger) => {
    const { container } = render(<TopMerchantsBreakdown transactions={ledger} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when there are no outflows', () => {
    const { container } = render(
      <TopMerchantsBreakdown transactions={[makeTransaction({ Amount: -10 })]} />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('ranks merchants by outflow, falls back to name then Unknown, and limits rows', () => {
    render(
      <TopMerchantsBreakdown
        maxRowsRendered={3}
        transactions={[
          makeTransaction({ MerchantName: 'Big Store', Amount: 100, Date: '2025-06-30' }),
          makeTransaction({ MerchantName: 'Big Store', Amount: 50, Date: '2025-06-29' }),
          makeTransaction({ MerchantName: ' ', Name: 'Name Only', Amount: 40, Date: '2025-06-28' }),
          makeTransaction({ MerchantName: '', Name: '', Amount: 30, Date: '2025-06-01' }),
          makeTransaction({ MerchantName: 'Tiny', Amount: 1, Date: '2025-01-01' }),
          makeTransaction({ MerchantName: 'Refund', Amount: -500 }),
        ]}
      />
    )
    expect(screen.getByText('Top merchants')).toBeInTheDocument()
    expect(screen.getByText('Big Store')).toBeInTheDocument()
    expect(screen.getByText('Name Only')).toBeInTheDocument()
    expect(screen.getByText('Unknown')).toBeInTheDocument()
    expect(screen.queryByText('Tiny')).not.toBeInTheDocument()
    expect(screen.queryByText('Refund')).not.toBeInTheDocument()
    expect(screen.getByText('$150.00')).toBeInTheDocument()
    expect(screen.getByText(/2 tx · today/)).toBeInTheDocument()
    expect(screen.getByText(/1 tx · 2d ago/)).toBeInTheDocument()
    expect(screen.getByText(/1 tx · 4w ago/)).toBeInTheDocument()
  })

  it.each([
    ['2025-06-29', 'yesterday'],
    ['2025-06-20', '1w ago'],
    ['2025-03-30', '3mo ago'],
  ])('describes %s as %s', (date, phrase) => {
    render(<TopMerchantsBreakdown transactions={[makeTransaction({ Amount: 5, Date: date })]} />)
    expect(screen.getByText(new RegExp(phrase))).toBeInTheDocument()
  })

  it('omits the relative phrase when the date is unparseable or empty', () => {
    render(
      <TopMerchantsBreakdown
        transactions={[
          makeTransaction({ MerchantName: 'Bad Date', Amount: 5, Date: 'zzzz-zz-zz' }),
          makeTransaction({ MerchantName: 'No Date', Amount: 4, Date: '' }),
        ]}
      />
    )
    expect(screen.getAllByText(/1 tx$/, { selector: 'span' })).toHaveLength(2)
  })
})
