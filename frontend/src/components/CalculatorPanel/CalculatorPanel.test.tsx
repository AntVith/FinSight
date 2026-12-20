import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

const renderPanel = (kind: 'budget' | 'growth' | 'payoff', band: Parameters<typeof CalculatorPanel>[0]['incomeBand']) =>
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

  describe('payoff', () => {
    const budgetInput = () => screen.getByLabelText(/Monthly amount for all three debts/)

    it('compares avalanche and snowball on sample debts and labels them as sample', () => {
      renderPanel('payoff', null)
      expect(screen.getByText(/Sample debts only, not your data/)).toBeInTheDocument()
      expect(screen.getByText(/^Avalanche \(highest rate first\): \d+ months, about \$[\d,.]+ interest\. Order: /)).toBeInTheDocument()
      expect(screen.getByText(/^Snowball \(smallest balance first\): \d+ months/)).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('pays interest no higher with avalanche than snowball', () => {
      renderPanel('payoff', null)
      const interest = (name: RegExp) =>
        Number(screen.getByText(name).textContent?.match(/about \$([\d,.]+) interest/)?.[1].replace(/,/g, ''))
      expect(interest(/^Avalanche/)).toBeLessThanOrEqual(interest(/^Snowball/))
    })

    it.each(['0', '-50', '400.5', 'abc', ''])('rejects %j as the monthly amount', async (value) => {
      const user = userEvent.setup()
      renderPanel('payoff', null)
      await user.clear(budgetInput())
      if (value) await user.type(budgetInput(), value)
      expect(screen.getByRole('alert')).toHaveTextContent('Enter a whole dollar amount greater than zero.')
      expect(budgetInput()).toHaveAttribute('aria-invalid', 'true')
      expect(screen.queryByText(/^Avalanche/)).not.toBeInTheDocument()
    })

    it('rejects a budget below the minimum payments', async () => {
      const user = userEvent.setup()
      renderPanel('payoff', null)
      await user.clear(budgetInput())
      await user.type(budgetInput(), '100')
      expect(screen.getByRole('alert')).toHaveTextContent('The budget must cover the minimum payments, $175.00 a month.')
    })

    it('recovers when the input becomes valid again', async () => {
      const user = userEvent.setup()
      renderPanel('payoff', null)
      await user.clear(budgetInput())
      await user.type(budgetInput(), '0')
      await user.clear(budgetInput())
      await user.type(budgetInput(), '500')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(screen.getByText(/^Avalanche/)).toBeInTheDocument()
    })
  })
})
