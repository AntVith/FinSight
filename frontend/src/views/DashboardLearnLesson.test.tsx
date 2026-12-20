import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { LEARN_DISCLAIMER, lessons } from '../content'
import { LearnContext } from '../context/LearnContext'
import type { LearnContextValue } from '../context/LearnContext'
import { makeLearnValue } from '../test/learn'
import { levelForXp } from '../utils/learnLevels'
import { DashboardLearnLesson } from './DashboardLearnLesson'

const renderLesson = (lessonId: string, overrides: Partial<LearnContextValue> = {}, state?: unknown) => {
  const value = makeLearnValue(overrides)
  render(
    <MemoryRouter initialEntries={[{ pathname: `/dashboard/learn/${lessonId}`, state }]}>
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
    expect(screen.getByText(`Tax year ${lesson.taxYear}`, { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: `Sources (${lesson.sources.length})` })).toHaveAttribute('href', '#sources')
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

  it('keeps a completed lesson readable and offers a practice quiz that never calls the API', async () => {
    const user = userEvent.setup()
    const value = renderLesson(lesson.id, { completedLessonIds: [lesson.id] })
    expect(screen.getByText(/Lesson completed/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Practice quiz' })).toBeInTheDocument()
    for (const [index, question] of lesson.quiz.entries()) {
      const radios = screen.getAllByRole('radio').filter((radio) => radio.getAttribute('name') === `quiz-${index}`)
      await user.click(radios[question.correctIndex])
    }
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByText(/All correct/)).toBeInTheDocument()
    expect(value.completeLesson).not.toHaveBeenCalled()
  })

  it('links back to the track tab of the lesson', () => {
    renderLesson(lessons.find((candidate) => candidate.track === 'taxes_and_programs')?.id ?? '')
    expect(screen.getByRole('link', { name: 'Taxes and programs' })).toHaveAttribute(
      'href',
      '/dashboard/learn?tab=taxes-and-programs',
    )
  })

  it('has one h1 with the lesson title and a Go to the quiz link to the quiz wrapper', () => {
    renderLesson(lesson.id)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(lesson.title)
    expect(screen.getByRole('link', { name: 'Go to the quiz' })).toHaveAttribute('href', '#quiz')
    expect(document.getElementById('quiz')).toContainElement(screen.getByRole('region', { name: 'Quiz' }))
  })

  it('focuses the title only when navigation state asks for it', () => {
    renderLesson(lesson.id, {}, { focusHeading: true })
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })

  it('does not move focus without the focusHeading state', () => {
    renderLesson(lesson.id)
    expect(screen.getByRole('heading', { level: 1 })).not.toHaveFocus()
  })

  it('shows the completed chip for a finished lesson', () => {
    renderLesson(lesson.id, { completedLessonIds: [lesson.id] })
    expect(screen.getByText(`Completed, ${lesson.xp} XP earned`)).toBeInTheDocument()
  })

  it('celebrates a level change once after the lesson page sees it', () => {
    const quiet = makeLearnValue()
    const view = (value: LearnContextValue) => (
      <MemoryRouter initialEntries={[`/dashboard/learn/${lesson.id}`]}>
        <LearnContext.Provider value={value}>
          <Routes>
            <Route path="/dashboard/learn/:lessonId" element={<DashboardLearnLesson />} />
          </Routes>
        </LearnContext.Provider>
      </MemoryRouter>
    )
    const { rerender } = render(view(quiet))
    expect(screen.queryByText(/You reached/)).not.toBeInTheDocument()
    rerender(view(makeLearnValue({ completedLessonIds: [lesson.id], xp: 20, levelProgress: levelForXp(20) })))
    expect(screen.getByText('You reached Seedling.')).toBeInTheDocument()
  })

  it('does not celebrate when progress finishes loading on a deep link', () => {
    const view = (value: LearnContextValue) => (
      <MemoryRouter initialEntries={[`/dashboard/learn/${lesson.id}`]}>
        <LearnContext.Provider value={value}>
          <Routes>
            <Route path="/dashboard/learn/:lessonId" element={<DashboardLearnLesson />} />
          </Routes>
        </LearnContext.Provider>
      </MemoryRouter>
    )
    const { rerender } = render(view(makeLearnValue({ status: 'loading' })))
    rerender(view(makeLearnValue({ status: 'ready', completedLessonIds: [lesson.id], xp: 20, levelProgress: levelForXp(20) })))
    expect(screen.queryByText(/You reached/)).not.toBeInTheDocument()
  })

  it('shows the income call to action on the budget lesson without a band', () => {
    renderLesson('budget-50-30-20')
    expect(screen.getByRole('link', { name: 'Add your income to get the most out of Learn' })).toBeInTheDocument()
  })

  it('shows a friendly not-found for an unknown lesson', () => {
    renderLesson('nope')
    expect(screen.getByRole('heading', { level: 1, name: 'We could not find that lesson' })).toBeInTheDocument()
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
