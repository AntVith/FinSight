import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FakeAuthSession } from '../../test/authSession'
import { LandingCta } from './LandingCta'

const session = vi.hoisted(
  (): FakeAuthSession => ({
    sessionBootstrapFinished: true,
    authenticatedUser: null,
    signInWithPassword: vi.fn(),
    signUpWithCredentials: vi.fn(),
    enterDemoSandboxSession: vi.fn(),
    signOutAndClearStoredSession: vi.fn(),
    demoCredentialsConfiguredOnBuild: true,
    isDemoSession: false,
  })
)

vi.mock('../../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))

const renderCta = () =>
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<LandingCta />} />
        <Route path="/dashboard" element={<p>Dashboard page</p>} />
      </Routes>
    </MemoryRouter>
  )

describe('LandingCta', () => {
  beforeEach(() => {
    session.demoCredentialsConfiguredOnBuild = true
    session.authenticatedUser = null
    session.enterDemoSandboxSession.mockReset()
  })

  it('offers the demo and a sign-up link when demo credentials are configured', () => {
    renderCta()
    expect(screen.getByRole('button', { name: 'Try the demo' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Create an account/ })).toHaveAttribute('href', '/register')
  })

  it('shows a dashboard link instead of the demo for a signed-in user', () => {
    session.authenticatedUser = { id: 1, email: 'jo.smith@example.test' }
    renderCta()
    expect(screen.getByRole('link', { name: 'Go to dashboard' })).toHaveAttribute('href', '/dashboard')
    expect(screen.queryByRole('button', { name: 'Try the demo' })).not.toBeInTheDocument()
  })

  it('opens the dashboard after the demo session starts', async () => {
    session.enterDemoSandboxSession.mockResolvedValue(undefined)
    renderCta()
    await userEvent.click(screen.getByRole('button', { name: 'Try the demo' }))
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument()
  })

  it('shows a plain message when the demo fails', async () => {
    session.enterDemoSandboxSession.mockRejectedValue(new Error('down'))
    renderCta()
    await userEvent.click(screen.getByRole('button', { name: 'Try the demo' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Demo login is not available right now')
    expect(screen.getByRole('button', { name: 'Try the demo' })).toBeEnabled()
  })

  it('makes Create an account the only action, with no warning, when the demo is not configured', () => {
    session.demoCredentialsConfiguredOnBuild = false
    renderCta()
    expect(screen.queryByRole('button', { name: 'Try the demo' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
