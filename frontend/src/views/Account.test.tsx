import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import type { FakeAuthSession } from '../test/authSession'
import { Account } from './Account'

const session = vi.hoisted(
  (): FakeAuthSession => ({
    sessionBootstrapFinished: true,
    authenticatedUser: { id: 1, email: 'person@example.test' },
    signInWithPassword: vi.fn(),
    signUpWithCredentials: vi.fn(),
    enterDemoSandboxSession: vi.fn(),
    signOutAndClearStoredSession: vi.fn(),
    demoCredentialsConfiguredOnBuild: false,
    isDemoSession: false,
  })
)

vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/account" element={<Account />}>
          <Route index element={<p>general body</p>} />
          <Route path="security" element={<p>security body</p>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )

describe('Account', () => {
  it('paints its own light and dark page surface', () => {
    renderAt('/account')
    const surface = screen.getByTestId('account-surface')
    expect(surface).toHaveClass('bg-slate-50', 'dark:bg-gray-950', 'min-h-screen')
    expect(surface).toContainElement(screen.getByRole('main'))
  })

  it('renders one h1, the email, the tabs, and the index outlet', () => {
    renderAt('/account')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Account' })).toBeInTheDocument()
    expect(screen.getByText('person@example.test')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Account sections' })).toBeInTheDocument()
    expect(screen.getByText('general body')).toBeInTheDocument()
  })

  it('renders the nested tab outlet with a back link', () => {
    renderAt('/account/security')
    expect(screen.getByText('security body')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to account' })).toBeInTheDocument()
  })

  it('omits the email line without a session user', () => {
    session.authenticatedUser = null
    renderAt('/account')
    expect(screen.queryByText('person@example.test')).not.toBeInTheDocument()
    session.authenticatedUser = { id: 1, email: 'person@example.test' }
  })
})
