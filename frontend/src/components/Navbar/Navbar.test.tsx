import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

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

  it('shows app navigation, user initials and sign out in application mode', async () => {
    const user = userEvent.setup()
    const onTerminateSessionClicked = vi.fn()
    renderNavbar({
      presentationVariant: 'application',
      authenticatedUserMailbox: 'jo.smith@example.test',
      onTerminateSessionClicked,
    })
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: 'Connect bank' })).toHaveAttribute('href', '/connect')
    expect(screen.getByText('JO')).toBeInTheDocument()
    expect(screen.getByText('jo.smith@example.test')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(onTerminateSessionClicked).toHaveBeenCalledTimes(1)
  })

  it('falls back to default initials and tolerates a missing sign-out handler', async () => {
    const user = userEvent.setup()
    renderNavbar({ presentationVariant: 'application', authenticatedUserMailbox: '!!@example.test' })
    expect(screen.getByText('FS')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
  })

  it('omits the mailbox badge when signed out', () => {
    renderNavbar({ presentationVariant: 'application' })
    expect(screen.queryByText(/@/)).not.toBeInTheDocument()
  })
})
