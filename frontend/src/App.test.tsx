import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App, AppRoutesTree } from './App'
import type { FakeAuthSession } from './test/authSession'
import { server } from './test/server'
import { ThemeProvider } from './context/ThemeContext'
import { installViewport, resetViewport } from './test/viewport'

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

// The real AuthProvider is out of scope; routing is exercised against a stubbed session.
vi.mock('./context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  useAuthenticatedSession: () => session,
}))

// The Plaid hook is out of scope; the connect page renders against a stubbed hook result.
vi.mock('./hooks/usePlaidLink', () => ({
  usePlaidLinkHook: () => ({ isReady: true, isLoading: false, error: null, open: vi.fn() }),
}))

const renderAt = (path: string) =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutesTree />
      </MemoryRouter>
    </ThemeProvider>
  )

describe('App routing', () => {
  afterEach(() => resetViewport())

  beforeEach(() => {
    session.authenticatedUser = null
    session.sessionBootstrapFinished = true
    session.demoCredentialsConfiguredOnBuild = false
    session.enterDemoSandboxSession.mockReset()
    session.signOutAndClearStoredSession.mockReset()
    session.signOutAndClearStoredSession.mockResolvedValue(undefined)
    server.use(
      http.get('http://api.test/api/transactions', () => HttpResponse.json([])),
      http.get('http://api.test/api/accounts', () => HttpResponse.json([])),
      http.get('http://api.test/api/insights', () => HttpResponse.json({ status: 'no insights yet' }))
    )
  })

  it('renders the landing page with the marketing navbar', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 1, name: /Ditch the spreadsheets/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign up' })).toBeInTheDocument()
  })

  it('renders login and register pages', () => {
    const { unmount } = renderAt('/login')
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    unmount()
    renderAt('/register')
    expect(screen.getByRole('heading', { name: 'Join FinSight' })).toBeInTheDocument()
  })

  it('redirects signed-out visitors away from protected routes', () => {
    renderAt('/dashboard')
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('toggles the theme from the navbar', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
    document.documentElement.classList.remove('dark')
  })

  it('enters the demo from the marketing navbar and lands on the dashboard', async () => {
    const user = userEvent.setup()
    session.demoCredentialsConfiguredOnBuild = true
    session.enterDemoSandboxSession.mockImplementation(async () => {
      session.authenticatedUser = { id: 1, email: 'demo@example.test' }
    })
    renderAt('/')
    await user.click(screen.getByRole('button', { name: /Demo user/ }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument()
  })

  it('alerts when the demo shortcut fails', async () => {
    const user = userEvent.setup()
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    session.demoCredentialsConfiguredOnBuild = true
    session.enterDemoSandboxSession.mockRejectedValue(new Error('down'))
    renderAt('/')
    await user.click(screen.getByRole('button', { name: /Demo user/ }))
    expect(alert).toHaveBeenCalledWith('Demo login failed. Try signing in manually.')
    alert.mockRestore()
  })

  it('shows the dashboard sub navigation and signs out back to the landing page', async () => {
    const user = userEvent.setup()
    session.authenticatedUser = { id: 1, email: 'person@example.test' }
    renderAt('/dashboard')
    expect(await screen.findByRole('navigation', { name: 'Dashboard sections' })).toBeInTheDocument()
    expect(screen.queryByText('person@example.test')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Update data' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(screen.getByText('person@example.test')).toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Log out' }))
    expect(session.signOutAndClearStoredSession).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('heading', { level: 1, name: /Ditch the spreadsheets/ })).toBeInTheDocument()
  })

  it('moves focus to the new page heading when a mobile menu row is chosen', async () => {
    const user = userEvent.setup()
    installViewport(390)
    session.authenticatedUser = { id: 1, email: 'person@example.test' }
    renderAt('/dashboard')
    await screen.findByRole('heading', { level: 1, name: 'Overview' })
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    await user.click(screen.getByRole('link', { name: 'Transactions' }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'Transactions' })
    expect(heading).toHaveFocus()
    expect(screen.queryByRole('navigation', { name: 'Dashboard sections' })).not.toBeInTheDocument()
  })

  it('leaves focus on the tab when a desktop tab is clicked', async () => {
    const user = userEvent.setup()
    session.authenticatedUser = { id: 1, email: 'person@example.test' }
    renderAt('/dashboard')
    await screen.findByRole('heading', { level: 1, name: 'Overview' })
    await user.click(screen.getByRole('link', { name: 'Accounts' }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'Accounts' })
    expect(heading).not.toHaveFocus()
  })

  it('renders the connect page for signed-in users', () => {
    session.authenticatedUser = { id: 1, email: 'person@example.test' }
    renderAt('/connect')
    expect(screen.getByRole('heading', { name: 'Link an account' })).toBeInTheDocument()
  })

  it('composes the providers in App', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    )
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })
})
