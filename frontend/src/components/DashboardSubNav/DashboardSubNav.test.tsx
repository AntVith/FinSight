import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { DashboardSubNav } from './DashboardSubNav'

describe('DashboardSubNav', () => {
  it('links to each dashboard section and marks the active tab', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard/transactions']}>
        <DashboardSubNav />
      </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: 'Accounts' })).toHaveAttribute('href', '/dashboard/accounts')
    expect(screen.getByRole('link', { name: 'Transactions' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current')
  })
})
