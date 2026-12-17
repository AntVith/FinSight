import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FakeAuthSession } from '../test/authSession'
import { Landing } from './Landing'

const session = vi.hoisted(
  (): FakeAuthSession => ({
    sessionBootstrapFinished: true,
    authenticatedUser: null,
    signInWithPassword: vi.fn(),
    signUpWithCredentials: vi.fn(),
    enterDemoSandboxSession: vi.fn(),
    signOutAndClearStoredSession: vi.fn(),
    demoCredentialsConfiguredOnBuild: false,
    isDemoSession: false,
  })
)

// The real AuthProvider is out of scope; the page only reads one flag from the session.
vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))

describe('Landing', () => {
  beforeEach(() => {
    session.demoCredentialsConfiguredOnBuild = false
  })

  it('renders the hero, sign-up actions, preview and narrative sections', async () => {
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    )
    expect(
      screen.getByRole('heading', { level: 1, name: /Ditch the spreadsheets/ })
    ).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Get started/ })[0]).toHaveAttribute('href', '/register')
    expect(screen.getAllByRole('link', { name: 'Sign in' })[0]).toHaveAttribute('href', '/login')
    expect(screen.getByText('Product preview')).toBeInTheDocument()
    expect(screen.getByText(/Demo login is not configured/)).toBeInTheDocument()
    expect(await screen.findByText('AI Financial Insights')).toBeInTheDocument()
  })

  it('hides the demo warning when demo credentials are configured', () => {
    session.demoCredentialsConfiguredOnBuild = true
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    )
    expect(screen.queryByText(/Demo login is not configured/)).not.toBeInTheDocument()
  })
})
