import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { AccountTabs } from './AccountTabs'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AccountTabs />
    </MemoryRouter>
  )

describe('AccountTabs', () => {
  it('lists the five tabs as links', () => {
    renderAt('/account')
    const nav = screen.getByRole('navigation', { name: 'Account sections' })
    expect(nav).toHaveTextContent('GeneralLinked banksAppearancePrivacy and consentsSecurity')
    expect(screen.getByRole('link', { name: 'Linked banks' })).toHaveAttribute('href', '/account/banks')
  })

  it('marks only the active tab with aria-current', () => {
    renderAt('/account/privacy')
    expect(screen.getByRole('link', { name: 'Privacy and consents' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'General' })).not.toHaveAttribute('aria-current')
  })

  it('marks General active at the account root', () => {
    renderAt('/account')
    expect(screen.getByRole('link', { name: 'General' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows the stacked list and no back link at the account root', () => {
    renderAt('/account')
    expect(screen.queryByRole('link', { name: 'Back to account' })).not.toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Account sections' })).not.toHaveClass('hidden')
  })

  it('shows a mobile-only back link and hides the list below md on tab pages', () => {
    renderAt('/account/banks')
    const back = screen.getByRole('link', { name: 'Back to account' })
    expect(back).toHaveAttribute('href', '/account')
    expect(back).toHaveClass('md:hidden')
    expect(screen.getByRole('navigation', { name: 'Account sections' })).toHaveClass('hidden', 'md:block')
  })

  it('reaches tabs by keyboard', async () => {
    const user = userEvent.setup()
    renderAt('/account')
    await user.tab()
    expect(screen.getByRole('link', { name: 'General' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('link', { name: 'Linked banks' })).toHaveFocus()
  })
})
