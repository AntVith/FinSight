import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { lessons } from '../../content'
import { LearnLessonCard } from './LearnLessonCard'

const lesson = lessons[0]

const renderCard = (completed: boolean, recommended = false) =>
  render(
    <MemoryRouter>
      <LearnLessonCard lesson={lesson} completed={completed} recommended={recommended} />
    </MemoryRouter>,
  )

describe('LearnLessonCard', () => {
  it('links to the lesson and shows it as not started', () => {
    renderCard(false)
    expect(screen.getByRole('link')).toHaveAttribute('href', `/dashboard/learn/${lesson.id}`)
    expect(screen.getByText('Not started')).toBeInTheDocument()
    expect(screen.queryByText('Related to your answer')).not.toBeInTheDocument()
  })

  it('shows completed and suggested states', () => {
    renderCard(true, true)
    expect(screen.getByText('Completed')).toBeInTheDocument()
    expect(screen.getByText('Related to your answer')).toBeInTheDocument()
  })
})
