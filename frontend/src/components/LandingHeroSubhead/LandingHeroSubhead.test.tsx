import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LandingHeroSubhead } from './LandingHeroSubhead'

describe('LandingHeroSubhead', () => {
  it('exposes the three beats once as a single sr-only sentence', () => {
    render(<LandingHeroSubhead />)
    const sentence = screen.getByText('1 click update. 1 clear picture. 1 home base.')
    expect(sentence).toHaveClass('sr-only')
    expect(screen.getAllByText(/click update/)).toHaveLength(2)
  })

  it('hides the numeral and visual lines from assistive tech', () => {
    render(<LandingHeroSubhead />)
    const numeral = screen.getByText('1', { selector: 'span[aria-hidden="true"]' })
    expect(numeral).toHaveClass('text-brand-600')
    for (const line of ['click update.', 'clear picture.', 'home base.']) {
      expect(screen.getByText(line).closest('[aria-hidden="true"]')).not.toBeNull()
    }
  })

  it('renders the support line and no em-dash', () => {
    const { container } = render(<LandingHeroSubhead className="mt-4" />)
    expect(
      screen.getByText('Budgets, spending, and net worth, brought together from your linked accounts.'),
    ).toBeVisible()
    expect(container.textContent).not.toContain('\u2014')
    expect(container.firstChild).toHaveClass('mt-4')
  })
})
