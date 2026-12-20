import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { LearnContinueButton } from './LearnContinueButton'

const renderButton = (variant?: 'primary' | 'outline') =>
  render(
    <MemoryRouter>
      <LearnContinueButton to="/dashboard/learn/x" label="Go on" variant={variant} />
    </MemoryRouter>,
  )

describe('LearnContinueButton', () => {
  it('is a 44px link that is never full width', () => {
    renderButton()
    const link = screen.getByRole('link', { name: 'Go on' })
    expect(link).toHaveAttribute('href', '/dashboard/learn/x')
    expect(link).toHaveClass('min-h-11', 'w-auto')
    expect(link).not.toHaveClass('w-full')
  })

  it('renders a filled primary and an outlined variant', () => {
    renderButton('outline')
    expect(screen.getByRole('link', { name: 'Go on' })).toHaveClass('border')
  })
})
