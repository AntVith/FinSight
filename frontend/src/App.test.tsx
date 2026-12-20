import { render, screen, waitFor, within } from '@testing-library/react'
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
    expect(screen.getByRole('heading', { level: 1, name: 'Personal finance, simplified.' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Get started' })).toBeInTheDocument()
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

  it('toggles the theme from the account appearance tab only', async () => {
    const user = userEvent.setup()
    session.authenticatedUser = { id: 1, email: 'person@example.test' }
    renderAt('/account/appearance')
    expect(screen.queryByRole('button', { name: /Switch to/ })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Dark' }))
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true')
    document.documentElement.classList.remove('dark')
    localStorage.removeItem('finsight_theme')
  })

  it.each([
    ['/account', 'General'],
    ['/account/banks', 'Linked banks'],
    ['/account/appearance', 'Appearance'],
    ['/account/privacy', 'Privacy and consents'],
    ['/account/security', 'Security'],
  ])('renders %s with its tab heading for signed-in users', async (path, heading) => {
    session.authenticatedUser = { id: 1, email: 'person@example.test' }
    renderAt(path)
    expect(await screen.findByRole('heading', { level: 1, name: 'Account' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: heading })).toBeInTheDocument()
  })

  it('redirects signed-out visitors from account pages to sign in', () => {
    renderAt('/account/security')
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('serves terms and privacy without signing in, with the marketing navbar', () => {
    const { unmount } = renderAt('/terms')
    expect(screen.getByRole('heading', { name: 'Terms of service' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Get started' })).toBeInTheDocument()
    unmount()
    renderAt('/privacy')
    expect(screen.getByRole('heading', { name: 'Privacy policy' })).toBeInTheDocument()
  })

  it('redirects the old dashboard accounts path to the linked banks tab', async () => {
    session.authenticatedUser = { id: 1, email: 'person@example.test' }
    renderAt('/dashboard/accounts')
    expect(await screen.findByRole('heading', { level: 2, name: 'Linked banks' })).toBeInTheDocument()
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
    expect(await screen.findByRole('heading', { level: 1, name: 'Personal finance, simplified.' })).toBeInTheDocument()
  })

  it('makes no learn API call for signed-out visitors', async () => {
    const learnRequests = vi.fn()
    server.use(
      http.get('http://api.test/api/learn/progress', () => {
        learnRequests()
        return HttpResponse.json({ completed: [], profile: {} })
      })
    )
    renderAt('/')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(learnRequests).not.toHaveBeenCalled()
  })

  it('shows the level icon in the account menu for signed-in users', async () => {
    session.authenticatedUser = { id: 1, email: 'person@example.test' }
    server.use(
      http.get('http://api.test/api/learn/progress', () =>
        HttpResponse.json({
          completed: [],
          profile: { monthly_income_band: null, has_children: null, has_student_loans: null },
        })
      )
    )
    renderAt('/connect')
    const menuButton = screen.getByRole('button', { name: 'Account menu' })
    await waitFor(() => expect(within(menuButton).getByRole('img', { name: 'Sprout' })).toBeInTheDocument())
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
    await user.click(screen.getByRole('link', { name: 'Transactions' }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'Transactions' })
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
