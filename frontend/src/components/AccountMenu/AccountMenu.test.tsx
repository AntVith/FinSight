import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { AccountMenu } from './AccountMenu'

const EMAIL = 'a-rather-long-address.for.testing@example.test'

const renderMenu = () => {
  const onLogout = vi.fn()
  render(
    <>
      <button type="button">elsewhere</button>
      <AccountMenu email={EMAIL} onLogout={onLogout} />
    </>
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

  it('opens on click with the email label and focuses Log out', async () => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    await user.click(trigger)
    const menu = screen.getByRole('menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('aria-controls', menu.id)
    expect(screen.getAllByRole('menuitem')).toHaveLength(1)
    expect(screen.getByRole('menuitem', { name: 'Log out' })).toHaveFocus()
    expect(screen.getByText(EMAIL)).toHaveAttribute('title', EMAIL)
    expect(screen.getByText(EMAIL)).toHaveClass('truncate')
  })

  it.each(['{Enter}', ' '])('opens from the keyboard with %j', async (key) => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    trigger.focus()
    await user.keyboard(key)
    expect(screen.getByRole('menuitem', { name: 'Log out' })).toHaveFocus()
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

  it('keeps focus on the only item for arrow, Home and End keys', async () => {
    const user = userEvent.setup()
    const { trigger } = renderMenu()
    await user.click(trigger)
    const item = screen.getByRole('menuitem', { name: 'Log out' })
    for (const key of ['{ArrowDown}', '{ArrowUp}', '{Home}', '{End}']) {
      await user.keyboard(key)
      expect(item).toHaveFocus()
    }
    expect(screen.getByRole('menu')).toBeInTheDocument()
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
    render(<AccountMenu email={EMAIL} onLogout={vi.fn()} open={false} onOpenChange={onOpenChange} />)
    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})
