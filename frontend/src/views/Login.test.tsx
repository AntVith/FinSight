import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FakeAuthSession } from '../test/authSession'
import { Login } from './Login'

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

// The real AuthProvider is out of scope; the form is exercised against a stubbed session.
vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))

const Destination = () => <p>{`arrived at ${useLocation().pathname}`}</p>

const renderLogin = (entry = '/login') =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Destination />} />
      </Routes>
    </MemoryRouter>
  )

const fillAndSubmit = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText('Email'), '  person@example.test ')
  await user.type(screen.getByLabelText('Password'), 'a-fake-password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('Login', () => {
  beforeEach(() => {
    session.signInWithPassword.mockReset()
    session.enterDemoSandboxSession.mockReset()
    session.demoCredentialsConfiguredOnBuild = false
  })

  it('signs in with trimmed credentials and goes to the dashboard', async () => {
    const user = userEvent.setup()
    session.signInWithPassword.mockResolvedValue(undefined)
    renderLogin()
    await fillAndSubmit(user)
    expect(session.signInWithPassword).toHaveBeenCalledWith({
      email: 'person@example.test',
      password: 'a-fake-password',
    })
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('honours a safe returnTo path', async () => {
    const user = userEvent.setup()
    session.signInWithPassword.mockResolvedValue(undefined)
    renderLogin('/login?returnTo=%2Fconnect')
    await fillAndSubmit(user)
    expect(await screen.findByText('arrived at /connect')).toBeInTheDocument()
  })

  it('ignores an unsafe returnTo path', async () => {
    const user = userEvent.setup()
    session.signInWithPassword.mockResolvedValue(undefined)
    renderLogin('/login?returnTo=%2F%2Fevil.example.test')
    await fillAndSubmit(user)
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('shows an error and stays put when credentials are rejected', async () => {
    const user = userEvent.setup()
    session.signInWithPassword.mockRejectedValue(new Error('401'))
    renderLogin()
    await fillAndSubmit(user)
    expect(await screen.findByText('Email or password is incorrect. Please try again.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })

  it('shows a busy label while signing in', async () => {
    const user = userEvent.setup()
    let release: () => void = () => {}
    session.signInWithPassword.mockReturnValue(new Promise<void>((resolve) => (release = resolve)))
    renderLogin()
    await fillAndSubmit(user)
    expect(await screen.findByRole('button', { name: 'Signing you in…' })).toBeDisabled()
    release()
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('hides the demo shortcut when demo credentials are not configured', () => {
    renderLogin()
    expect(screen.queryByRole('button', { name: 'Try the demo' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register')
  })

  it('enters the demo when configured', async () => {
    const user = userEvent.setup()
    session.demoCredentialsConfiguredOnBuild = true
    session.enterDemoSandboxSession.mockResolvedValue(undefined)
    renderLogin()
    await user.click(screen.getByRole('button', { name: 'Try the demo' }))
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('reports when the demo is unavailable', async () => {
    const user = userEvent.setup()
    session.demoCredentialsConfiguredOnBuild = true
    session.enterDemoSandboxSession.mockRejectedValue(new Error('down'))
    renderLogin()
    await user.click(screen.getByRole('button', { name: 'Try the demo' }))
    expect(await screen.findByText('Demo login is not available right now. Try again shortly.')).toBeInTheDocument()
  })
})
