import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { lessons } from '../../content'
import { LearnLessonCard } from './LearnLessonCard'

const lesson = lessons[0]

const renderCard = (props: { completed: boolean; recommended?: boolean; upNext?: boolean }) =>
  render(
    <MemoryRouter>
      <LearnLessonCard lesson={lesson} {...props} />
    </MemoryRouter>,
  )

describe('LearnLessonCard', () => {
  it('shows an incomplete lesson with XP and quiz question count', () => {
    renderCard({ completed: false })
    expect(screen.getByRole('link')).toHaveAttribute('href', `/dashboard/learn/${lesson.id}`)
    expect(screen.getByText(`${lesson.xp} XP, ${lesson.quiz.length} quiz questions`)).toBeInTheDocument()
    expect(screen.queryByText('Up next')).not.toBeInTheDocument()
    expect(screen.queryByText('Related to your answer')).not.toBeInTheDocument()
  })

  it('keeps a completed row compact with earned XP and no question count', () => {
    renderCard({ completed: true })
    expect(screen.getByText(`${lesson.xp} XP earned`)).toBeInTheDocument()
    expect(screen.queryByText(/quiz questions/)).not.toBeInTheDocument()
    expect(screen.getByRole('link')).not.toHaveClass('border')
    expect(screen.getByRole('link')).toHaveClass('min-h-[44px]')
    expect(screen.getByText('Completed,', { exact: false })).toHaveClass('sr-only')
  })

  it('highlights the up next lesson and tags related lessons', () => {
    renderCard({ completed: false, upNext: true, recommended: true })
    expect(screen.getByText('Up next')).toBeInTheDocument()
    expect(screen.getByText('Related to your answer')).toBeInTheDocument()
  })
})
