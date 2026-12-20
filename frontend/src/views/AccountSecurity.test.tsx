import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { AccountSecurity } from './AccountSecurity'

const signOutAndClearStoredSession = vi.fn()
vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => ({ signOutAndClearStoredSession }),
}))

describe('AccountSecurity', () => {
  it('states honestly what is not available yet', () => {
    render(<MemoryRouter><AccountSecurity /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 2, name: 'Security' })).toBeInTheDocument()
    expect(
      screen.getByText('Password change and signing out of all devices are not available yet.')
    ).toBeInTheDocument()
  })

  it('logs out through the session', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><AccountSecurity /></MemoryRouter>)
    await user.click(screen.getByRole('button', { name: 'Log out' }))
    await waitFor(() => expect(signOutAndClearStoredSession).toHaveBeenCalledTimes(1))
  })
})
