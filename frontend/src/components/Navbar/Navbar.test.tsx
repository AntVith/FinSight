import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { installViewport, resetViewport } from '../../test/viewport'
import { Navbar } from './Navbar'

type NavbarProps = React.ComponentProps<typeof Navbar>

const renderNavbar = (props: Partial<NavbarProps> = {}) => {
  const onToggleAppearance = vi.fn()
  render(
    <MemoryRouter>
      <Navbar
        presentationVariant="marketing"
        isDarkAppearance={false}
        onToggleAppearance={onToggleAppearance}
        {...props}
      />
    </MemoryRouter>
  )
  return { onToggleAppearance }
}

describe('Navbar', () => {
  beforeEach(() => installViewport(1280))
  afterEach(() => resetViewport())

  it('shows auth links on marketing pages and toggles the theme', async () => {
    const user = userEvent.setup()
    const { onToggleAppearance } = renderNavbar()
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register')
    expect(screen.queryByRole('button', { name: /Demo user/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
    expect(onToggleAppearance).toHaveBeenCalledTimes(1)
  })

  it('labels the toggle for light mode when dark is active', () => {
    renderNavbar({ isDarkAppearance: true })
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
  })

  it('offers the demo shortcut when enabled and handles clicks', async () => {
    const user = userEvent.setup()
    const onSandboxDemoShortcutTriggered = vi.fn()
    renderNavbar({ sandboxDemoShortcutEnabled: true, onSandboxDemoShortcutTriggered })
    await user.click(screen.getByRole('button', { name: /Demo user/ }))
    expect(onSandboxDemoShortcutTriggered).toHaveBeenCalledTimes(1)
  })

  it('disables the demo shortcut while busy', () => {
    renderNavbar({ sandboxDemoShortcutEnabled: true, sandboxDemoBusy: true, onSandboxDemoShortcutTriggered: vi.fn() })
    expect(screen.getByRole('button', { name: /Entering/ })).toBeDisabled()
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
    expect(screen.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(screen.getByText('jo.smith@example.test')).toBeInTheDocument()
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

  describe('below md', () => {
    beforeEach(() => installViewport(390))

    it('offers the dashboard sections and Connect bank in the Menu sheet', async () => {
      const user = userEvent.setup()
      renderNavbar({ presentationVariant: 'application', authenticatedUserMailbox: 'jo@example.test' })
      await user.click(screen.getByRole('button', { name: 'Menu' }))
      const sheet = screen.getByRole('navigation', { name: 'Dashboard sections' })
      expect(sheet).toHaveTextContent('OverviewTransactionsAccountsBudgetsConnect bank')
    })

    it('shows the marketing menu while keeping Sign up visible', async () => {
      const user = userEvent.setup()
      renderNavbar()
      expect(screen.getByRole('link', { name: 'Sign up' })).toBeInTheDocument()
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
