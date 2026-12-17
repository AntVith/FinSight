import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { ThemeProvider, useTheme } from './ThemeContext'

const Probe = () => {
  const { isDark, toggleDark } = useTheme()
  return (
    <button type="button" onClick={toggleDark}>
      {isDark ? 'dark' : 'light'}
    </button>
  )
}

describe('ThemeProvider', () => {
  afterEach(() => {
    document.documentElement.classList.remove('dark')
  })

  it('defaults to light and toggles, persisting the choice', async () => {
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    )

    expect(screen.getByRole('button')).toHaveTextContent('light')
    await user.click(screen.getByRole('button'))
    expect(screen.getByRole('button')).toHaveTextContent('dark')
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('finsight_theme')).toBe('dark')

    await user.click(screen.getByRole('button'))
    expect(document.documentElement).not.toHaveClass('dark')
    expect(localStorage.getItem('finsight_theme')).toBe('light')
  })

  it('starts dark when previously stored', () => {
    localStorage.setItem('finsight_theme', 'dark')
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    )
    expect(screen.getByRole('button')).toHaveTextContent('dark')
    expect(document.documentElement).toHaveClass('dark')
  })

  it('exposes a no-op default outside a provider', async () => {
    const user = userEvent.setup()
    render(<Probe />)
    await user.click(screen.getByRole('button'))
    expect(screen.getByRole('button')).toHaveTextContent('light')
  })
})
