import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { LearnContext } from '../../context/LearnContext'
import type { LearnContextValue, LearnStatus } from '../../context/LearnContext'
import { levelForXp } from '../../utils/learnLevels'
import { AccountMenu } from './AccountMenu'

const EMAIL = 'a-rather-long-address.for.testing@example.test'

const renderMenu = () => {
  const onLogout = vi.fn()
  render(
    <MemoryRouter>
      <button type="button">elsewhere</button>
      <AccountMenu email={EMAIL} onLogout={onLogout} />
    </MemoryRouter>
  )
  return { onLogout, trigger: screen.getByRole('button', { name: 'Account menu' }) }
}

describe('AccountMenu', () => {
  it('declares its popup semantics while closed', () => {
    const { trigger } = renderMenu()
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('opens on click with the email label and focuses Account', async () => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    await user.click(trigger)
    const menu = screen.getByRole('menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('aria-controls', menu.id)
    expect(screen.getAllByRole('menuitem')).toHaveLength(2)
    expect(screen.getByRole('menuitem', { name: 'Account' })).toHaveFocus()
    expect(screen.getByText(EMAIL)).toHaveAttribute('title', EMAIL)
    expect(screen.getByText(EMAIL)).toHaveClass('truncate')
  })

  it.each(['{Enter}', ' '])('opens from the keyboard with %j', async (key) => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    trigger.focus()
    await user.keyboard(key)
    expect(screen.getByRole('menuitem', { name: 'Account' })).toHaveFocus()
  })

  it('closes on Escape and returns focus to the button', async () => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes on an outside click', async () => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'elsewhere' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('closes on Tab', async () => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    await user.click(trigger)
    await user.tab()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('moves focus between the two items with arrow, Home and End keys', async () => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    await user.click(trigger)
    const accountItem = screen.getByRole('menuitem', { name: 'Account' })
    const logoutItem = screen.getByRole('menuitem', { name: 'Log out' })
    await user.keyboard('{ArrowDown}')
    expect(logoutItem).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(accountItem).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(logoutItem).toHaveFocus()
    await user.keyboard('{Home}')
    expect(accountItem).toHaveFocus()
    await user.keyboard('{End}')
    expect(logoutItem).toHaveFocus()
    expect(screen.getByRole('menu')).toBeInTheDocument()
  })

  it('links the Account item to /account and closes on choose', async () => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    await user.click(trigger)
    const accountItem = screen.getByRole('menuitem', { name: 'Account' })
    expect(accountItem).toHaveAttribute('href', '/account')
    await user.click(accountItem)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('opens with ArrowDown on the button', async () => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menu')).toBeInTheDocument()
  })

  it('runs the logout handler once and closes', async () => {
    const user = userEvent.setup()
    const { trigger, onLogout } = renderMenu()
    await user.click(trigger)
    await user.click(screen.getByRole('menuitem', { name: 'Log out' }))
    expect(onLogout).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('reports open changes when controlled', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <MemoryRouter>
        <AccountMenu email={EMAIL} onLogout={vi.fn()} open={false} onOpenChange={onOpenChange} />
      </MemoryRouter>
    )
    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  describe('level icon', () => {
    const renderWithLearn = (status: LearnStatus, xp: number) => {
      const value: LearnContextValue = {
        status,
        completedLessonIds: [],
        profile: { monthly_income_band: null, has_children: null, has_student_loans: null },
        xp,
        levelProgress: levelForXp(xp),
        saveError: null,
        completeLesson: vi.fn(),
        resetProgress: vi.fn(),
        updateProfile: vi.fn(),
        clearProfile: vi.fn(),
        reload: vi.fn(),
      }
      render(
        <MemoryRouter>
          <LearnContext.Provider value={value}>
            <AccountMenu email={EMAIL} onLogout={vi.fn()} />
          </LearnContext.Provider>
        </MemoryRouter>
      )
    }

    it('shows the current level as the profile icon when progress is ready', () => {
      renderWithLearn('ready', 1000)
      const expected = levelForXp(1000).level
      expect(expected.id).not.toBe('sprout')
      expect(screen.getByRole('img', { name: expected.name })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Account menu' })).toHaveAccessibleDescription(
        `Learn level: ${expected.name}`
      )
    })

    it.each(['loading', 'error'] as const)('falls back to the sprout icon while %s', (status) => {
      renderWithLearn(status, 1000)
      expect(screen.getByRole('img', { name: 'Sprout' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument()
    })

    it('renders the sprout icon without a Learn provider and drops the person glyph', () => {
      const { trigger } = renderMenu()
      expect(screen.getByRole('img', { name: 'Sprout' })).toBeInTheDocument()
      expect(trigger).toHaveAccessibleName('Account menu')
      expect(trigger.querySelector('circle[cx="12"][cy="8"]')).toBeNull()
    })
  })
})
