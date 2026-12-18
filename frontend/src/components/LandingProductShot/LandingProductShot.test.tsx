import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { landingNetWorthSummary } from '../../data/landingMock'
import { LandingProductShot } from './LandingProductShot'

describe('LandingProductShot', () => {
  it('shows the four KPIs, matching the hero visual for Cash and Credit owed', () => {
    render(<LandingProductShot />)
    const cash = screen.getByText('Cash').closest('div')
    const credit = screen.getByText('Credit owed').closest('div')
    expect(cash).not.toBeNull()
    expect(credit).not.toBeNull()
    expect(within(cash as HTMLElement).getByText('$12,480')).toBeInTheDocument()
    expect(within(credit as HTMLElement).getByText('$1,320')).toBeInTheDocument()
    expect(landingNetWorthSummary.groupTotals.cash).toBe(12480)
    expect(landingNetWorthSummary.groupTotals.credit).toBe(1320)
    expect(screen.getByText('Spent this month')).toBeInTheDocument()
    expect(screen.getByText('Left in budgets')).toBeInTheDocument()
  })

  it('shows net worth with its delta and a text label on the over-pace budget row', () => {
    render(<LandingProductShot />)
    expect(screen.getByText('$48,210')).toBeInTheDocument()
    expect(screen.getByText(/\+\$3,140 in 6 months/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Net worth rising over six months' })).toBeInTheDocument()
    expect(screen.getByText('On pace to go over')).toBeInTheDocument()
    expect(screen.getByText('$412 / $600')).toBeInTheDocument()
  })
})
