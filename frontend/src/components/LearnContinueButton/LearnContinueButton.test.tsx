import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { LearnContinueButton } from './LearnContinueButton'

const renderButton = (variant?: 'primary' | 'outline') =>
  render(
    <MemoryRouter>
      <LearnContinueButton to="/dashboard/learn/lessons/fake-lesson" label="Go on" variant={variant} />
    </MemoryRouter>,
  )

describe('LearnContinueButton', () => {
  it('links to the given lesson with its label', () => {
    renderButton()
    expect(screen.getByRole('link', { name: 'Go on' })).toHaveAttribute('href', '/dashboard/learn/lessons/fake-lesson')
  })

  it('is a 44px link that is never full width, with light and dark brand fills and a 3px focus ring', () => {
    renderButton()
    const link = screen.getByRole('link', { name: 'Go on' })
    expect(link).toHaveClass('min-h-11', 'w-auto', 'bg-brand-600', 'text-white', 'dark:bg-brand-400', 'dark:text-brand-950')
    expect(link.className).toContain('focus-visible:outline-3')
    expect(link).not.toHaveClass('w-full')
  })

  it('renders an outlined variant', () => {
    renderButton('outline')
    expect(screen.getByRole('link', { name: 'Go on' })).toHaveClass('border')
  })
})
