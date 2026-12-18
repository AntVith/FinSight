import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { server } from '../../test/server'
import { SpendingByMonthCard } from './SpendingByMonthCard'

const API = 'http://api.test'

// jsdom has no layout; report a fixed size so the chart (and its focusable month ticks) render.
class SizedResizeObserver {
  private readonly callback: ResizeObserverCallback
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
  }
  observe(target: Element): void {
    const box = [{ inlineSize: 560, blockSize: 240 }]
    this.callback(
      [{ target, contentRect: { width: 560, height: 240 } as DOMRectReadOnly, contentBoxSize: box, borderBoxSize: box, devicePixelContentBoxSize: box }],
      this as unknown as ResizeObserver
    )
  }
  unobserve(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', SizedResizeObserver)
})
const NOW = new Date(2026, 5, 15)

const trends = {
  months: [
    { month: '2026-01', total: 0, categories: [] },
    { month: '2026-02', total: 0, categories: [] },
    { month: '2026-03', total: 1000, categories: [{ category_primary: 'FOOD_AND_DRINK', total: 600 }, { category_primary: 'TRAVEL', total: 400 }] },
    { month: '2026-04', total: 800, categories: [{ category_primary: 'ENTERTAINMENT', total: 800 }] },
    {
      month: '2026-05',
      total: 900,
      categories: [
        { category_primary: 'FOOD_AND_DRINK', total: 300 },
        { category_primary: 'TRAVEL', total: 250 },
        { category_primary: 'ENTERTAINMENT', total: 150 },
        { category_primary: 'RENT_AND_UTILITIES', total: 100 },
        { category_primary: 'OTHER', total: 60 },
        { category_primary: 'MEDICAL', total: 40 },
      ],
    },
    { month: '2026-06', total: 300, categories: [{ category_primary: 'FOOD_AND_DRINK', total: 300 }] },
  ],
}

const mockTrends = (body: object = trends, status = 200) =>
  server.use(http.get(`${API}/api/insights/trends`, () => HttpResponse.json(body, { status })))

describe('SpendingByMonthCard', () => {
  it('shows a loading status, then the current month drill-in by default', async () => {
    mockTrends()
    render(<SpendingByMonthCard refreshKey={null} now={NOW} />)
    expect(screen.getByRole('status', { name: 'Loading trends' })).toBeInTheDocument()
    const list = await screen.findByRole('list', { name: 'June by category' })
    expect(within(list).getByText('Food And Drink')).toBeInTheDocument()
    expect(screen.getByText('Settled transactions')).toBeInTheDocument()
  })

  it('drops leading empty months and has no legend component', async () => {
    mockTrends()
    render(<SpendingByMonthCard refreshKey={null} now={NOW} />)
    await screen.findByRole('list', { name: 'June by category' })
    expect(screen.getByRole('button', { name: 'March, $1,000' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^January/ })).not.toBeInTheDocument()
    expect(document.querySelector('.recharts-legend-wrapper')).toBeNull()
  })

  it('selects a month by click and by keyboard and sums the drill-in to the month total', async () => {
    mockTrends()
    render(<SpendingByMonthCard refreshKey={null} now={NOW} />)
    await screen.findByRole('list', { name: 'June by category' })

    await userEvent.click(screen.getByRole('button', { name: 'April, $800' }))
    expect(screen.getByRole('list', { name: 'April by category' })).toHaveTextContent('Entertainment')

    const may = screen.getByRole('button', { name: 'May, $900' })
    may.focus()
    await userEvent.keyboard('{Enter}')
    expect(may).toHaveAttribute('aria-pressed', 'true')
    const list = screen.getByRole('list', { name: 'May by category' })
    const rows = within(list).getAllByRole('listitem')
    expect(rows).toHaveLength(5)
    expect(rows[4]).toHaveTextContent('Everything else')
    expect(rows[4]).toHaveTextContent('$100')

    const march = screen.getByRole('button', { name: 'March, $1,000' })
    march.focus()
    await userEvent.keyboard(' ')
    expect(screen.getByRole('list', { name: 'March by category' })).toBeInTheDocument()
  })

  it('shows the empty message when there is no spend', async () => {
    mockTrends({ months: [{ month: '2026-06', total: 0, categories: [] }] })
    render(<SpendingByMonthCard refreshKey={null} now={NOW} />)
    expect(await screen.findByText(/No spending to compare yet/)).toBeInTheDocument()
  })

  it('shows an error with a retry that reloads', async () => {
    mockTrends({ error: 'boom' }, 500)
    render(<SpendingByMonthCard refreshKey={null} now={NOW} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your spending trends.')
    mockTrends()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('list', { name: 'June by category' })).toBeInTheDocument()
  })
})

describe('SpendingByMonthCard value labels', () => {
  it('labels each bar with its own month, including an interior $0 month and the on-pace projection', async () => {
    mockTrends({
      months: [
        { month: '2026-02', total: 3120, categories: [] },
        { month: '2026-03', total: 0, categories: [] },
        { month: '2026-04', total: 2700, categories: [] },
        { month: '2026-06', total: 300, categories: [{ category_primary: 'TRAVEL', total: 300 }] },
      ],
    })
    render(<SpendingByMonthCard refreshKey={null} now={NOW} />)
    await screen.findByRole('list', { name: 'June by category' })
    const labels = [...document.querySelectorAll('.recharts-bar text')].map((node) => node.textContent)
    expect(labels).toEqual(['$3.1k', '$0', '$2.7k', 'on pace $600'])
  })
})
