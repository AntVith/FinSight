import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'

import { installViewport, resizeViewport, resetViewport } from '../../test/viewport'
import { DashboardSubNav } from './DashboardSubNav'

const renderSubNav = (children?: React.ReactNode) =>
  render(
    <MemoryRouter initialEntries={['/dashboard/transactions']}>
      <DashboardSubNav>{children}</DashboardSubNav>
    </MemoryRouter>
  )

describe('DashboardSubNav', () => {
  afterEach(() => resetViewport())

  it('links to each dashboard section and marks the active tab', () => {
    installViewport(1280)
    renderSubNav()
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: 'Accounts' })).toHaveAttribute('href', '/dashboard/accounts')
    expect(screen.getByRole('link', { name: 'Transactions' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current')
  })

  it('links the Learn tab and marks it current on lesson pages', () => {
    installViewport(1280)
    render(
      <MemoryRouter initialEntries={['/dashboard/learn/some-lesson']}>
        <DashboardSubNav />
      </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: 'Learn' })).toHaveAttribute('href', '/dashboard/learn')
    expect(screen.getByRole('link', { name: 'Learn' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current')
  })

  it('sticks under the navbar and below its overlays, on desktop and mobile', () => {
    installViewport(390)
    const { container } = renderSubNav(<button type="button">Slot action</button>)
    const row = container.firstElementChild as HTMLElement
    expect(row).toHaveClass('sticky', 'top-[73px]', 'md:top-[65px]', 'z-40', 'backdrop-blur-2xl')
    expect(row.className).toContain('dark:bg-[#0b0e1a]/85')
  })

  it('renders the actions slot next to the tabs', () => {
    installViewport(1280)
    renderSubNav(<button type="button">Slot action</button>)
    expect(screen.getByRole('button', { name: 'Slot action' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Dashboard sections' })).toBeInTheDocument()
  })

  it('does not render the tab strip below md but keeps the actions slot', () => {
    installViewport(390)
    renderSubNav(<button type="button">Slot action</button>)
    expect(screen.queryByRole('navigation', { name: 'Dashboard sections' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Overview' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Slot action' })).toBeInTheDocument()
  })

  it('brings the tabs back when the viewport grows to md', () => {
    installViewport(390)
    renderSubNav()
    resizeViewport(768)
    expect(screen.getByRole('link', { name: 'Budgets' })).toBeInTheDocument()
  })

  it('shows a non-link current-tab label below md only', () => {
    installViewport(390)
    renderSubNav()
    const label = screen.getByTestId('current-tab-label')
    expect(label).toHaveTextContent('Transactions')
    expect(label.closest('a')).toBeNull()
  })

  it('labels lesson routes as Learn on a phone', () => {
    installViewport(390)
    render(
      <MemoryRouter initialEntries={['/dashboard/learn/some-lesson']}>
        <DashboardSubNav />
      </MemoryRouter>
    )
    expect(screen.getByTestId('current-tab-label')).toHaveTextContent('Learn')
  })

  it('labels the index route as Overview and hides the label at md and up', () => {
    installViewport(390)
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardSubNav />
      </MemoryRouter>
    )
    expect(screen.getByTestId('current-tab-label')).toHaveTextContent('Overview')
    resizeViewport(768)
    expect(screen.queryByTestId('current-tab-label')).not.toBeInTheDocument()
  })
})
