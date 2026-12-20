import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { installViewport, resetViewport } from '../../test/viewport'
import { Navbar } from './Navbar'

type NavbarProps = React.ComponentProps<typeof Navbar>

const renderNavbar = (props: Partial<NavbarProps> = {}) => {
  render(
    <MemoryRouter>
      <Navbar
        presentationVariant="marketing"
        {...props}
      />
    </MemoryRouter>
  )
}

describe('Navbar', () => {
  beforeEach(() => installViewport(1280))
  afterEach(() => resetViewport())

  it('shows the marketing links, Sign in and Get started, with no theme toggle', () => {
    renderNavbar()
    const primary = screen.getByRole('navigation', { name: 'Primary' })
    expect(within(primary).getByRole('link', { name: 'What it does' })).toHaveAttribute('href', '/#what-it-does')
    expect(within(primary).getByRole('link', { name: 'Security' })).toHaveAttribute('href', '/#security')
    expect(within(primary).getByRole('link', { name: 'Questions' })).toHaveAttribute('href', '/#questions')
    expect(within(primary).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register')
    expect(screen.queryByRole('button', { name: /Demo user/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Account menu' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /mode/ })).not.toBeInTheDocument()
  })

  it('keeps the signed-in state visible on the marketing variant', () => {
    renderNavbar({ authenticatedUserMailbox: 'jo.smith@example.test' })
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Get started' })).not.toBeInTheDocument()
  })

  it('shows app navigation and an account menu with log out in application mode', async () => {
    const user = userEvent.setup()
    const onTerminateSessionClicked = vi.fn()
    renderNavbar({
      presentationVariant: 'application',
      authenticatedUserMailbox: 'jo.smith@example.test',
      onTerminateSessionClicked,
    })
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: 'Connect bank' })).toHaveAttribute('href', '/connect')
    expect(screen.queryByText('jo.smith@example.test')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Accounts' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /mode/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(screen.getByText('jo.smith@example.test')).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Account' })).toHaveAttribute('href', '/account')
    await user.click(screen.getByRole('menuitem', { name: 'Log out' }))
    expect(onTerminateSessionClicked).toHaveBeenCalledTimes(1)
  })

  it('tolerates a missing logout handler', async () => {
    const user = userEvent.setup()
    renderNavbar({ presentationVariant: 'application', authenticatedUserMailbox: 'jo@example.test' })
    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    await user.click(screen.getByRole('menuitem', { name: 'Log out' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('omits the account menu when signed out', () => {
    renderNavbar({ presentationVariant: 'application' })
    expect(screen.queryByRole('button', { name: 'Account menu' })).not.toBeInTheDocument()
  })

  it('links the logo to the dashboard when signed in', () => {
    renderNavbar({ presentationVariant: 'marketing', authenticatedUserMailbox: 'user@example.com' })
    expect(screen.getByRole('link', { name: 'FinSight' })).toHaveAttribute('href', '/dashboard')
  })

  it('links the logo to the landing page when signed out', () => {
    renderNavbar()
    expect(screen.getByRole('link', { name: 'FinSight' })).toHaveAttribute('href', '/')
  })

  describe('below md', () => {
    beforeEach(() => installViewport(390))

    it('offers the dashboard sections and Connect bank in the Menu sheet', async () => {
      const user = userEvent.setup()
      renderNavbar({ presentationVariant: 'application', authenticatedUserMailbox: 'jo@example.test' })
      await user.click(screen.getByRole('button', { name: 'Menu' }))
      const sheet = screen.getByRole('navigation', { name: 'Dashboard sections' })
      expect(sheet).toHaveTextContent('OverviewTransactionsBudgetsLearnConnect bank')
    })

    it('shows the marketing menu while keeping Get started visible', async () => {
      const user = userEvent.setup()
      renderNavbar()
      expect(screen.getByRole('link', { name: 'Get started' })).toBeInTheDocument()
      expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Menu' }))
      const sheet = screen.getByRole('navigation', { name: 'Site' })
      expect(sheet).toHaveTextContent('What it doesSecurityQuestionsSign in')
    })

    it('keeps only one overlay open between the sheet and the account menu', async () => {
      const user = userEvent.setup()
      renderNavbar({ presentationVariant: 'application', authenticatedUserMailbox: 'jo@example.test' })
      const menuButton = screen.getByRole('button', { name: 'Menu' })
      const accountButton = screen.getByRole('button', { name: 'Account menu' })

      await user.click(menuButton)
      await user.click(accountButton)
      expect(accountButton).toHaveAttribute('aria-expanded', 'true')
      expect(menuButton).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('navigation', { name: 'Dashboard sections' })).not.toBeInTheDocument()

      await user.click(menuButton)
      expect(menuButton).toHaveAttribute('aria-expanded', 'true')
      expect(accountButton).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })
  })
})
