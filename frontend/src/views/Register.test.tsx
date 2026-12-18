import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FakeAuthSession } from '../test/authSession'
import { Register } from './Register'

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

const renderRegister = () =>
  render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Destination />} />
      </Routes>
    </MemoryRouter>
  )

const fillAndSubmit = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText('Email'), 'person@example.test')
  await user.type(screen.getByLabelText('First name'), ' Pat ')
  await user.type(screen.getByLabelText('Last name'), ' Example ')
  await user.type(screen.getByLabelText(/Password/), 'a-fake-password')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
}

const conflictError = (status: number) =>
  new AxiosError('failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

describe('Register', () => {
  beforeEach(() => {
    session.signUpWithCredentials.mockReset()
    session.enterDemoSandboxSession.mockReset()
    session.demoCredentialsConfiguredOnBuild = false
  })

  it('registers with trimmed values and goes to the dashboard', async () => {
    const user = userEvent.setup()
    session.signUpWithCredentials.mockResolvedValue(undefined)
    renderRegister()
    await fillAndSubmit(user)
    expect(session.signUpWithCredentials).toHaveBeenCalledWith({
      email: 'person@example.test',
      password: 'a-fake-password',
      first_name: 'Pat',
      last_name: 'Example',
    })
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('explains a duplicate email', async () => {
    const user = userEvent.setup()
    session.signUpWithCredentials.mockRejectedValue(conflictError(409))
    renderRegister()
    await fillAndSubmit(user)
    expect(await screen.findByText('An account with that email already exists.')).toBeInTheDocument()
  })

  it('falls back to the password length hint for other failures', async () => {
    const user = userEvent.setup()
    session.signUpWithCredentials.mockRejectedValue(new Error('boom'))
    renderRegister()
    await fillAndSubmit(user)
    expect(await screen.findByText('Password must be at least 10 characters.')).toBeInTheDocument()
  })

  it('shows a busy label while submitting', async () => {
    const user = userEvent.setup()
    let release: () => void = () => {}
    session.signUpWithCredentials.mockReturnValue(new Promise<void>((resolve) => (release = resolve)))
    renderRegister()
    await fillAndSubmit(user)
    expect(await screen.findByRole('button', { name: 'Creating your account…' })).toBeDisabled()
    release()
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('hides the demo shortcut when not configured', () => {
    renderRegister()
    expect(screen.queryByRole('button', { name: 'Try the demo' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  })

  it('enters the demo when configured, and reports failures', async () => {
    const user = userEvent.setup()
    session.demoCredentialsConfiguredOnBuild = true
    session.enterDemoSandboxSession.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(undefined)
    renderRegister()

    await user.click(screen.getByRole('button', { name: 'Try the demo' }))
    expect(await screen.findByText('Demo login is not available right now. Try again shortly.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try the demo' }))
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('does not ask for income, children, or student loans at sign-up', () => {
    renderRegister()
    expect(screen.queryByLabelText(/income/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/child/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/student|loan/i)).not.toBeInTheDocument()
  })
})
