import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { makeAccount, makeTransaction } from '../../test/fixtures'
import { NetWorthCard } from './NetWorthCard'

// jsdom has no layout; report a fixed size so the chart renders its axis ticks and tooltip.
class SizedResizeObserver {
  private readonly callback: ResizeObserverCallback
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
  }
  observe(target: Element): void {
    const box = [{ inlineSize: 640, blockSize: 224 }]
    this.callback(
      [{ target, contentRect: { width: 640, height: 224 } as DOMRectReadOnly, contentBoxSize: box, borderBoxSize: box, devicePixelContentBoxSize: box }],
      this as unknown as ResizeObserver
    )
  }
  unobserve(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', SizedResizeObserver)
})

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

  it('formats axis ticks as month and day for 6M and month only for 1Y', async () => {
    render(<NetWorthCard accounts={accounts} transactions={longHistory} now={NOW} loading={false} />)
    const axisText = () => [...document.querySelectorAll('.recharts-cartesian-axis-tick-value')].map((node) => node.textContent ?? '')
    expect(axisText().some((label) => /^[A-Z][a-z]{2} \d{1,2}$/.test(label))).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: '1Y' }))
    const oneYear = axisText()
    expect(oneYear.length).toBeGreaterThan(0)
    expect(oneYear.every((label) => /^[A-Z][a-z]{2}$/.test(label))).toBe(true)
  })

  it('shows a tooltip with the dated net worth on hover', async () => {
    render(<NetWorthCard accounts={accounts} transactions={longHistory} now={NOW} loading={false} />)
    const surface = document.querySelector('.recharts-wrapper') as HTMLElement
    fireEvent.mouseEnter(surface, { clientX: 600, clientY: 100 })
    fireEvent.mouseMove(surface, { clientX: 600, clientY: 100 })
    await waitFor(() => expect(document.querySelector('.recharts-tooltip-wrapper')).toHaveTextContent('Net worth'))
    const tooltip = document.querySelector('.recharts-tooltip-wrapper')
    expect(tooltip).toHaveTextContent(/\$[\d,]+/)
    expect(tooltip).toHaveTextContent(/[A-Z][a-z]{2} \d{1,2}/)
  })

  it('prefixes a negative net worth with a minus sign', () => {
    render(
      <NetWorthCard
        accounts={[makeAccount({ id: 1, type: 'credit', balance_current: 900 })]}
        transactions={[]}
        now={NOW}
        loading={false}
      />
    )
    expect(screen.getByText('-$900')).toBeInTheDocument()
  })
})
