import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { CalculatorPanel } from './CalculatorPanel'

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts')
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  }
})

const renderPanel = (kind: 'budget' | 'growth', band: Parameters<typeof CalculatorPanel>[0]['incomeBand']) =>
  render(
    <MemoryRouter>
      <CalculatorPanel kind={kind} incomeBand={band} />
    </MemoryRouter>,
  )

describe('CalculatorPanel', () => {
  it('shows an approximate split from the income band', () => {
    renderPanel('budget', '4k_6k')
    expect(screen.getByText(/Approximate, based on the middle of your income range/)).toBeInTheDocument()
    expect(screen.getByText('Needs (50%): about $2,500.00 a month')).toBeInTheDocument()
    expect(screen.getByText('Savings (20%): about $1,000.00 a month')).toBeInTheDocument()
  })

  it('asks for income when there is no band', () => {
    renderPanel('budget', null)
    expect(screen.getByRole('link', { name: 'Add your income to get the most out of Learn' })).toHaveAttribute(
      'href',
      '/dashboard/learn?tab=you#about-you',
    )
  })

  it('labels growth figures as sample', () => {
    renderPanel('growth', null)
    expect(screen.getByText(/Sample figures only/)).toBeInTheDocument()
    expect(screen.getByText(/Sample result after 20 years/)).toBeInTheDocument()
  })
})
