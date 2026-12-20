import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { server } from '../test/server'
import type { FakeAuthSession } from '../test/authSession'
import { Connect } from './Connect'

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

const linkButtonProps = vi.hoisted(() => ({ onSuccess: null as null | (() => void | Promise<void>), disabled: false }))

// The real AuthProvider and the Plaid hook are out of scope; both are stubbed.
vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))
vi.mock('../components/LinkButton/LinkButton', () => ({
  LinkButton: (props: { onSuccess: () => void | Promise<void>; disabled?: boolean }) => {
    linkButtonProps.onSuccess = props.onSuccess
    linkButtonProps.disabled = props.disabled ?? false
    return (
      <button type="button" disabled={props.disabled} onClick={() => void props.onSuccess()}>
        Fake link
      </button>
    )
  },
}))

const Destination = () => <p>{`arrived at ${useLocation().pathname}`}</p>

const renderConnect = () =>
  render(
    <MemoryRouter initialEntries={['/connect']}>
      <Routes>
        <Route path="/connect" element={<Connect />} />
        <Route path="*" element={<Destination />} />
      </Routes>
    </MemoryRouter>
  )

describe('Connect', () => {
  beforeEach(() => {
    session.isDemoSession = false
    session.signOutAndClearStoredSession.mockReset()
    session.signOutAndClearStoredSession.mockResolvedValue(undefined)
  })

  it('syncs after linking and lands on the linked banks tab', async () => {
    const user = userEvent.setup()
    server.use(http.post('http://api.test/api/transactions/sync', () => HttpResponse.json({ status: 'accepted' }, { status: 202 })))
    renderConnect()
    expect(screen.getByRole('link', { name: 'Return to dashboard' })).toHaveAttribute('href', '/dashboard')
    await user.click(screen.getByRole('button', { name: 'Fake link' }))
    expect(await screen.findByText('arrived at /account/banks')).toBeInTheDocument()
  })

  it('reports a failed post-link sync', async () => {
    const user = userEvent.setup()
    server.use(http.post('http://api.test/api/transactions/sync', () => HttpResponse.json({ error: 'x' }, { status: 500 })))
    renderConnect()
    await user.click(screen.getByRole('button', { name: 'Fake link' }))
    expect(
      await screen.findByText('Link succeeded but transaction refresh failed. retry from the dashboard.')
    ).toBeInTheDocument()
  })

  it('shows progress while the sync runs', async () => {
    const user = userEvent.setup()
    let release: () => void = () => {}
    server.use(
      http.post('http://api.test/api/transactions/sync', async () => {
        await new Promise<void>((resolve) => (release = resolve))
        return HttpResponse.json({ status: 'accepted' }, { status: 202 })
      })
    )
    renderConnect()
    await user.click(screen.getByRole('button', { name: 'Fake link' }))
    expect(await screen.findByText(/Syncing your transactions/)).toBeInTheDocument()
    release()
    expect(await screen.findByText('arrived at /account/banks')).toBeInTheDocument()
  })

  it('disables linking for the demo session and offers sign up and sign in', async () => {
    const user = userEvent.setup()
    session.isDemoSession = true
    renderConnect()
    expect(screen.getByText(/Demo accounts already include a linked bank/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fake link' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Create an account' }))
    expect(await screen.findByText('arrived at /register')).toBeInTheDocument()
    expect(session.signOutAndClearStoredSession).toHaveBeenCalledTimes(1)
  })

  it('sends demo users to sign in', async () => {
    const user = userEvent.setup()
    session.isDemoSession = true
    renderConnect()
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('arrived at /login')).toBeInTheDocument()
  })
})
