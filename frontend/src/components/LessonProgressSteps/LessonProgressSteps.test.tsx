import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LessonProgressSteps } from './LessonProgressSteps'

describe('LessonProgressSteps', () => {
  it('marks Read as current for a new lesson and leaves Done unlinked', () => {
    render(<LessonProgressSteps completed={false} />)
    expect(screen.getByRole('link', { name: '1 Read' })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('link', { name: '2 Quiz' })).toHaveAttribute('href', '#quiz')
    expect(screen.getByText('3 Done').closest('a')).toBeNull()
  })

  it('marks Done as current once the lesson is completed', () => {
    render(<LessonProgressSteps completed />)
    expect(screen.getByRole('link', { name: '3 Done' })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('link', { name: '1 Read' })).not.toHaveAttribute('aria-current')
    expect(screen.getAllByRole('link')).toHaveLength(3)
  })

  it('gives every step link a focus-visible ring', () => {
    render(<LessonProgressSteps completed />)
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveClass('focus-visible:outline-3', 'dark:focus-visible:outline-cyan-300')
    }
  })
})
