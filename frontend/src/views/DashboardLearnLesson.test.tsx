import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { LEARN_DISCLAIMER, lessonStamp, lessons, tracks } from '../content'
import { LearnContext } from '../context/LearnContext'
import type { LearnContextValue } from '../context/LearnContext'
import { makeLearnValue } from '../test/learn'
import { levelForXp } from '../utils/learnLevels'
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

  it('links back to the track tab named by the track title only', () => {
    const taxLesson = lessons.find((candidate) => candidate.track === 'taxes_and_programs')
    renderLesson(taxLesson?.id ?? '')
    const trackTitle = tracks.find((track) => track.id === 'taxes_and_programs')?.title ?? ''
    const crumb = screen.getByRole('link', { name: trackTitle })
    expect(crumb).toHaveAttribute('href', '/dashboard/learn?tab=taxes-and-programs')
    expect(crumb).toHaveClass('min-h-11')
    expect(screen.queryByText(/Lesson \d+ of \d+/)).not.toBeInTheDocument()
  })

  it('has one top heading, meta chips without reading time, and the disclaimer once after the body', () => {
    renderLesson(lesson.id)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByText(`${lesson.xp} XP`)).toBeInTheDocument()
    expect(screen.getByText(`${lesson.quiz.length} quiz questions`)).toBeInTheDocument()
    expect(screen.queryByText(/min read|reading time/i)).not.toBeInTheDocument()
    const disclaimers = screen.getAllByText(LEARN_DISCLAIMER)
    expect(disclaimers).toHaveLength(1)
    const body = screen.getByTestId('lesson-body')
    expect(body.compareDocumentPosition(disclaimers[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('sets the reading column to 720px at 17px with 1.75 line height', () => {
    renderLesson(lesson.id)
    expect(screen.getByTestId('lesson-body')).toHaveClass('text-[17px]', 'leading-[1.75]')
    expect(screen.getByRole('article')).toHaveClass('max-w-[720px]')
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
    const banner = screen.getByText('You reached Seedling.')
    expect(banner).toBeInTheDocument()
    expect(banner.parentElement?.querySelector('svg')?.parentElement).toHaveClass('motion-safe:transition-transform')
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
    expect(screen.getByText('We could not find that lesson')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Learn' })).toHaveAttribute('href', '/dashboard/learn')
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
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
