import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { LEARN_DISCLAIMER, lessonStamp, lessons } from '../content'
import { LearnContext } from '../context/LearnContext'
import type { LearnContextValue } from '../context/LearnContext'
import { makeLearnValue } from '../test/learn'
import { DashboardLearnLesson } from './DashboardLearnLesson'

const renderLesson = (lessonId: string, overrides: Partial<LearnContextValue> = {}) => {
  const value = makeLearnValue(overrides)
  render(
    <MemoryRouter initialEntries={[`/dashboard/learn/${lessonId}`]}>
      <LearnContext.Provider value={value}>
        <Routes>
          <Route path="/dashboard/learn/:lessonId" element={<DashboardLearnLesson />} />
        </Routes>
      </LearnContext.Provider>
    </MemoryRouter>,
  )
  return value
}

const lesson = lessons[0]

describe('DashboardLearnLesson', () => {
  it('shows the stamp, disclaimer and source link', () => {
    renderLesson(lesson.id)
    expect(screen.getByText(lessonStamp(lesson))).toBeInTheDocument()
    expect(screen.getByText(LEARN_DISCLAIMER)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: lesson.sources[0].label })).toHaveAttribute('href', lesson.sources[0].url)
  })

  it('completes the lesson once after a passing quiz', async () => {
    const user = userEvent.setup()
    const value = renderLesson(lesson.id)
    for (const [index, question] of lesson.quiz.entries()) {
      const radios = screen.getAllByRole('radio', { checked: false }).filter((radio) =>
        radio.getAttribute('name') === `quiz-${index}`,
      )
      await user.click(radios[question.correctIndex])
    }
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(value.completeLesson).toHaveBeenCalledTimes(1)
    expect(value.completeLesson).toHaveBeenCalledWith(lesson.id)
  })

  it('shows a completed state instead of the quiz', () => {
    renderLesson(lesson.id, { completedLessonIds: [lesson.id] })
    expect(screen.getByText(/Lesson completed/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Check answers' })).not.toBeInTheDocument()
  })

  it('shows the income call to action on the budget lesson without a band', () => {
    renderLesson('budget-50-30-20')
    expect(screen.getByRole('link', { name: 'Add your income to get the most out of Learn' })).toBeInTheDocument()
  })

  it('shows a friendly not-found for an unknown lesson', () => {
    renderLesson('nope')
    expect(screen.getByText('We could not find that lesson')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Learn' })).toHaveAttribute('href', '/dashboard/learn')
  })

  it('keeps lesson text readable when saving fails', () => {
    renderLesson(lesson.id, { saveError: 'Could not save your progress. You can keep reading and try again.' })
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save your progress')
    expect(screen.getByRole('heading', { name: lesson.title })).toBeInTheDocument()
  })

  it('warns on a load error but still shows the lesson', () => {
    renderLesson(lesson.id, { status: 'error' })
    expect(screen.getByRole('alert')).toHaveTextContent('could not load your saved progress')
    expect(screen.getByRole('heading', { name: lesson.title })).toBeInTheDocument()
  })
})
