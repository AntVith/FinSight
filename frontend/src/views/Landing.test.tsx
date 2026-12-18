import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { FakeAuthSession } from '../test/authSession'
import { installViewport, resetViewport } from '../test/viewport'
import { Landing } from './Landing'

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

// The real AuthProvider is out of scope; the page reads the demo flag and the demo entry point.
vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))

const renderLanding = (initialEntry = '/') =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Landing />
    </MemoryRouter>
  )

describe('Landing', () => {
  beforeEach(() => {
    session.demoCredentialsConfiguredOnBuild = true
    installViewport(1280)
  })
  afterEach(() => resetViewport())

  it('shows the locked headline, the numbered subhead and its support line', () => {
    renderLanding()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Personal finance, simplified\.$/)
    expect(screen.getByText('1 click update. 1 clear picture. 1 home base.')).toBeInTheDocument()
    expect(
      screen.getByText('Budgets, spending, and net worth, brought together from your linked accounts.')
    ).toBeInTheDocument()
  })

  it('lists the sections in order with no tech-stack content', () => {
    renderLanding()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual([
      'Money is simpler when it is all in one place.',
      'Connected, never in control.',
      'Questions',
      'Start with a clear picture.',
    ])
    const tour = screen.getByRole('region', { name: 'Product tour' })
    const security = screen.getByRole('heading', { name: 'Connected, never in control.' })
    const closing = screen.getByRole('heading', { name: 'Start with a clear picture.' })
    const statement = screen.getByRole('heading', { name: /Money is simpler/ })
    const order = (first: Node, second: Node) =>
      Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(order(statement, tour)).toBe(true)
    expect(order(tour, security)).toBe(true)
    expect(order(security, closing)).toBe(true)
    expect(screen.queryByText(/Tech stack/i)).not.toBeInTheDocument()
  })

  it('provides the anchors the marketing navigation points at', () => {
    const { container } = renderLanding()
    for (const id of ['what-it-does', 'security', 'questions']) {
      expect(container.querySelector(`#${id}`)).not.toBeNull()
    }
    expect(container.querySelector('#what-it-does')).toContainElement(
      screen.getByRole('region', { name: 'Product tour' })
    )
  })

  it('scrolls to the section named by the URL hash', () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    renderLanding('/#security')
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('security'))
  })

  it('offers the demo as the primary action and a sign-up link, in the hero and the closing', () => {
    renderLanding()
    expect(screen.getAllByRole('button', { name: 'Try the demo' })).toHaveLength(2)
    for (const link of screen.getAllByRole('link', { name: /Create an account/ })) {
      expect(link).toHaveAttribute('href', '/register')
    }
    expect(screen.getAllByRole('link', { name: /Create an account/ })).toHaveLength(2)
  })

  it('makes Create an account primary with no warning when the demo is not configured', () => {
    session.demoCredentialsConfiguredOnBuild = false
    renderLanding()
    expect(screen.queryByRole('button', { name: 'Try the demo' })).not.toBeInTheDocument()
    const links = screen.getAllByRole('link', { name: 'Create an account' })
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveAttribute('href', '/register')
    expect(screen.queryByText(/not configured/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('has the closing line, footer links and the quiet test-bank line', () => {
    renderLanding()
    expect(screen.getByText('Link your accounts and you know where you stand.')).toBeInTheDocument()
    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByRole('link', { name: 'View source' })).toHaveAttribute(
      'href',
      expect.stringContaining('github.com')
    )
    expect(within(footer).getByRole('link', { name: 'Talk to the engineer' })).toBeInTheDocument()
    expect(footer).toHaveTextContent("Currently connected to Plaid's test banks. No real accounts are used.")
  })

  it('keeps the page copy honest: no banned phrases, no em-dashes, no sandbox badge', () => {
    const { container } = renderLanding()
    const pageText = container.textContent ?? ''
    expect(pageText).not.toMatch(/\u2014/)
    expect(pageText).not.toMatch(/automatic/i)
    expect(pageText).not.toMatch(/real[ -]time/i)
    expect(pageText).not.toMatch(/all your accounts/i)
    expect(pageText).not.toMatch(/sandbox/i)
    expect(pageText).not.toMatch(/not real/i)
  })

  it('shows five tabs and one panel at a time on a phone', () => {
    installViewport(390)
    renderLanding()
    expect(screen.getAllByRole('tab')).toHaveLength(5)
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1)
  })
})
