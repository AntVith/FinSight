import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { OverviewEmptyState } from './OverviewEmptyState'

describe('OverviewEmptyState', () => {
  it('prompts to connect, shows muted zero tiles and ghost cards, and no check-in', () => {
    render(
      <MemoryRouter>
        <OverviewEmptyState />
      </MemoryRouter>
    )
    expect(screen.getByRole('heading', { name: 'Connect an account to see your money here.' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Connect an account' })).toHaveAttribute('href', '/connect')
    expect(screen.getByText('Spent this month')).toBeInTheDocument()
    expect(screen.getByText('No budgets')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Net worth' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Budgets' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Check-in' })).not.toBeInTheDocument()
  })
})
