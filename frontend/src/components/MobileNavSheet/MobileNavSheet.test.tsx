import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { installViewport, resizeViewport, resetViewport } from '../../test/viewport'
import { MobileNavSheet } from './MobileNavSheet'
import type { MobileNavItem } from './MobileNavSheet'

const dashboardItems: MobileNavItem[] = [
  { label: 'Overview', to: '/dashboard', end: true },
  { label: 'Transactions', to: '/dashboard/transactions' },
  { label: 'Accounts', to: '/dashboard/accounts' },
  { label: 'Budgets', to: '/dashboard/budgets' },
  { label: 'Connect bank', to: '/connect', secondary: true },
]

const marketingItems: MobileNavItem[] = [
  { label: 'What it does', to: '/#what-it-does' },
  { label: 'Security', to: '/#security' },
  { label: 'Questions', to: '/#questions' },
  { label: 'Sign in', to: '/login', trackCurrent: false },
]

const renderSheet = (path = '/dashboard', items = dashboardItems, ariaLabel = 'Dashboard sections') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Link to="/dashboard/transactions">go transactions</Link>
      <button type="button">outside control</button>
      <MobileNavSheet items={items} ariaLabel={ariaLabel} />
    </MemoryRouter>
  )

const menuButton = () => screen.getByRole('button', { name: 'Menu' })

describe('MobileNavSheet', () => {
  beforeEach(() => installViewport(390))
  afterEach(() => resetViewport())

  it('renders a labelled hamburger that starts closed', () => {
    renderSheet()
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
    expect(menuButton()).toHaveAttribute('aria-controls', document.querySelector('nav')?.id)
    expect(screen.queryByRole('navigation', { name: 'Dashboard sections' })).not.toBeInTheDocument()
  })

  it('opens a nav of links (not a menu) and focuses the current page link', async () => {
    const user = userEvent.setup()
    renderSheet('/dashboard/budgets')
    await user.click(menuButton())
    const sheet = screen.getByRole('navigation', { name: 'Dashboard sections' })
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(sheet).toContainElement(screen.getByRole('link', { name: 'Connect bank' }))
    const budgets = screen.getByRole('link', { name: 'Budgets' })
    expect(budgets).toHaveAttribute('aria-current', 'page')
    expect(budgets).toHaveFocus()
    expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current')
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('marks Overview current only on the exact dashboard route', async () => {
    const user = userEvent.setup()
    renderSheet('/dashboard')
    await user.click(menuButton())
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Transactions' })).not.toHaveAttribute('aria-current')
  })

  it('renders marketing items with the Site label and focuses the first link', async () => {
    const user = userEvent.setup()
    renderSheet('/', marketingItems, 'Site')
    await user.click(menuButton())
    expect(screen.getByRole('navigation', { name: 'Site' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'What it does' })).toHaveFocus()
    expect(screen.getByRole('link', { name: 'Security' })).toHaveAttribute('href', '/#security')
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('link', { current: 'page' })).not.toBeInTheDocument()
  })

  it('closes from the X button and returns focus to it', async () => {
    const user = userEvent.setup()
    renderSheet()
    await user.click(menuButton())
    await user.click(menuButton())
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
    expect(menuButton()).toHaveFocus()
    expect(document.body.style.overflow).toBe('')
  })

  it('closes on Escape and returns focus to the button', async () => {
    const user = userEvent.setup()
    renderSheet()
    await user.click(menuButton())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('navigation', { name: 'Dashboard sections' })).not.toBeInTheDocument()
    expect(menuButton()).toHaveFocus()
  })

  it('closes on a tap of the dimmed page', async () => {
    const user = userEvent.setup()
    renderSheet()
    await user.click(menuButton())
    await user.click(screen.getByTestId('mobile-nav-scrim'))
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
    expect(menuButton()).toHaveFocus()
  })

  it('closes when an item is chosen and when the route changes', async () => {
    const user = userEvent.setup()
    renderSheet()
    await user.click(menuButton())
    await user.click(screen.getByRole('link', { name: 'Accounts' }))
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')

    await user.click(menuButton())
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true')
    act(() => screen.getByRole('link', { name: 'go transactions' }).click())
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
  })

  it('traps focus between the button and the sheet links', async () => {
    const user = userEvent.setup()
    renderSheet()
    await user.click(menuButton())
    await user.tab({ shift: true })
    expect(menuButton()).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('link', { name: 'Connect bank' })).toHaveFocus()
    await user.tab()
    expect(menuButton()).toHaveFocus()
    expect(screen.getByRole('button', { name: 'outside control' })).not.toHaveFocus()
  })

  it('closes and disappears when the viewport grows to md', async () => {
    const user = userEvent.setup()
    renderSheet()
    await user.click(menuButton())
    resizeViewport(768)
    expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Dashboard sections' })).not.toBeInTheDocument()
    resizeViewport(390)
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
  })

  it('reports open changes when controlled', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <MemoryRouter>
        <MobileNavSheet items={dashboardItems} ariaLabel="Dashboard sections" open={false} onOpenChange={onOpenChange} />
      </MemoryRouter>
    )
    await user.click(menuButton())
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
  })
})
