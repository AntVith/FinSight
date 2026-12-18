import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { OverviewLoadingSkeleton } from './OverviewLoadingSkeleton'

describe('OverviewLoadingSkeleton', () => {
  it('is one labelled status region with a placeholder per card', () => {
    render(<OverviewLoadingSkeleton />)
    expect(screen.getByRole('status', { name: 'Loading your dashboard' })).toBeInTheDocument()
    expect(document.querySelectorAll('section')).toHaveLength(9)
  })
})
