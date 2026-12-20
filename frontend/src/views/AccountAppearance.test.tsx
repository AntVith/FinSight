import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { ThemeProvider } from '../context/ThemeContext'
import { AccountAppearance } from './AccountAppearance'

const renderView = () =>
  render(
    <ThemeProvider>
      <AccountAppearance />
    </ThemeProvider>
  )

describe('AccountAppearance', () => {
  afterEach(() => {
    localStorage.removeItem('finsight_theme')
    document.documentElement.classList.remove('dark')
  })

  it('shows Light selected by default', () => {
    renderView()
    expect(screen.getByRole('heading', { level: 2, name: 'Appearance' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('switches to Dark, persists it, and switches back', async () => {
    const user = userEvent.setup()
    renderView()
    await user.click(screen.getByRole('button', { name: 'Dark' }))
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true')
    expect(localStorage.getItem('finsight_theme')).toBe('dark')
    expect(document.documentElement).toHaveClass('dark')

    await user.click(screen.getByRole('button', { name: 'Light' }))
    expect(localStorage.getItem('finsight_theme')).toBe('light')
    expect(document.documentElement).not.toHaveClass('dark')
  })

  it('does nothing when the current option is chosen again', async () => {
    const user = userEvent.setup()
    renderView()
    await user.click(screen.getByRole('button', { name: 'Light' }))
    expect(localStorage.getItem('finsight_theme')).toBeNull()
  })

  it('starts on Dark when the stored theme is dark', () => {
    localStorage.setItem('finsight_theme', 'dark')
    renderView()
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true')
  })
})
