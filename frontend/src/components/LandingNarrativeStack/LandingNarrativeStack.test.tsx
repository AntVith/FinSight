import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { LandingNarrativeStack } from './LandingNarrativeStack'

describe('LandingNarrativeStack', () => {
  it('renders capabilities, steps, tech stack and owner links', () => {
    render(
      <MemoryRouter>
        <LandingNarrativeStack />
      </MemoryRouter>
    )
    expect(screen.getByText('Connect your bank')).toBeInTheDocument()
    expect(screen.getByText('Claude narrates')).toBeInTheDocument()
    expect(screen.getByText('PostgreSQL')).toBeInTheDocument()
    for (const link of screen.getAllByRole('link', { name: /GitHub|Source|LinkedIn/i })) {
      expect(link).toHaveAttribute('href')
    }
  })
})
