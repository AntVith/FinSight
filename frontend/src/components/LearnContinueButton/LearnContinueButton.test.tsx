import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { LearnContinueButton } from './LearnContinueButton'

describe('LearnContinueButton', () => {
  it('links to the given lesson with its label', () => {
    render(
      <MemoryRouter>
        <LearnContinueButton to="/dashboard/learn/lessons/fake-lesson" label="Continue" />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', '/dashboard/learn/lessons/fake-lesson')
  })

  it('is at least 44px tall with light and dark brand fills and a focus ring', () => {
    render(
      <MemoryRouter>
        <LearnContinueButton to="/x" label="Start first lesson" />
      </MemoryRouter>,
    )
    const link = screen.getByRole('link', { name: 'Start first lesson' })
    expect(link).toHaveClass('min-h-[44px]', 'bg-brand-600', 'text-white', 'dark:bg-brand-400', 'dark:text-brand-950')
    expect(link.className).toContain('focus-visible:outline-2')
    expect(link).not.toHaveClass('w-full')
  })
})
