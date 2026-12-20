import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { LEARN_DISCLAIMER, disclaimerFor, lessons, professionalNoteFor, tracks } from '../content'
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

const answer = async (user: ReturnType<typeof userEvent.setup>, wrongIndexes: number[] = []) => {
  for (const [index, question] of lesson.quiz.entries()) {
    const radios = screen.getAllByRole('radio').filter((radio) => radio.getAttribute('name') === `quiz-${index}`)
    const target = wrongIndexes.includes(index) ? (question.correctIndex + 1) % radios.length : question.correctIndex
    await user.click(radios[target])
  }
  await user.click(screen.getByRole('button', { name: /^Check answers/ }))
}

describe('DashboardLearnLesson', () => {
  it('shows the stamp, disclaimer and source link', () => {
    renderLesson(lesson.id)
    expect(screen.getByText(`Last reviewed ${lesson.lastReviewed}`, { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: `Sources (${lesson.sources.length})` })).toHaveAttribute('href', '#sources')
    expect(screen.getByText(disclaimerFor(lesson))).toBeInTheDocument()
    expect(screen.getByRole('link', { name: lesson.sources[0].label })).toHaveAttribute('href', lesson.sources[0].url)
  })

  it('uses the tax disclaimer on tax lessons and the broader one elsewhere', () => {
    const taxLesson = lessons.find((candidate) => candidate.track === 'taxes_and_programs')!
    renderLesson(taxLesson.id)
    expect(screen.getByText(LEARN_DISCLAIMER)).toBeInTheDocument()
    expect(screen.queryByText(disclaimerFor(lesson))).not.toBeInTheDocument()
  })

  it('shows the professional note only on lessons that carry one', () => {
    const noted = lessons.find((candidate) => professionalNoteFor(candidate) !== null)!
    renderLesson(noted.id)
    expect(screen.getByTestId('professional-note')).toHaveTextContent(professionalNoteFor(noted)!)
  })

  it('shows no professional note on a plain lesson', () => {
    renderLesson(lesson.id)
    expect(screen.queryByTestId('professional-note')).not.toBeInTheDocument()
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
    expect(screen.queryByText(/Lesson completed\. You earned/)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Practice quiz' })).toBeInTheDocument()
    for (const [index, question] of lesson.quiz.entries()) {
      const radios = screen.getAllByRole('radio').filter((radio) => radio.getAttribute('name') === `quiz-${index}`)
      await user.click(radios[question.correctIndex])
    }
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByRole('status')).toHaveTextContent('Practice run, no XP added.')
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
    const disclaimers = screen.getAllByText(disclaimerFor(lesson))
    expect(disclaimers).toHaveLength(1)
    const body = screen.getByTestId('lesson-body')
    expect(body.compareDocumentPosition(disclaimers[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('sets the reading column to 720px at 17px with 1.75 line height', () => {
    renderLesson(lesson.id)
    expect(screen.getByTestId('lesson-body')).toHaveClass('text-[17px]', 'leading-[1.75]')
    expect(screen.getByRole('article')).toHaveClass('max-w-[720px]')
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

  it('celebrates a level change once, after a pass on this page', async () => {
    const user = userEvent.setup()
    const view = (value: LearnContextValue) => (
      <MemoryRouter initialEntries={[`/dashboard/learn/${lesson.id}`]}>
        <LearnContext.Provider value={value}>
          <Routes>
            <Route path="/dashboard/learn/:lessonId" element={<DashboardLearnLesson />} />
          </Routes>
        </LearnContext.Provider>
      </MemoryRouter>
    )
    const { rerender } = render(view(makeLearnValue()))
    expect(screen.queryByText(/You reached/)).not.toBeInTheDocument()
    await answer(user)
    rerender(view(makeLearnValue({ completedLessonIds: [lesson.id], xp: 20, levelProgress: levelForXp(20) })))
    const banner = screen.getByText('You reached Seedling.')
    expect(screen.getAllByText('You reached Seedling.')).toHaveLength(1)
    expect(banner.closest('[role="status"]')?.querySelector('.motion-safe\\:animate-level-pop')).not.toBeNull()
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

  it('shows results under the quiz heading on a pass and no old completion lines', async () => {
    const user = userEvent.setup()
    const value = renderLesson(lesson.id, { xp: lesson.xp, levelProgress: levelForXp(lesson.xp) })
    await answer(user)
    expect(value.completeLesson).toHaveBeenCalledTimes(1)
    const summary = screen.getByRole('status')
    expect(summary).toHaveTextContent(`${lesson.quiz.length} of ${lesson.quiz.length} correct`)
    expect(summary).toHaveTextContent(`+${lesson.xp} XP`)
    expect(screen.queryByText(/Lesson completed\. You earned/)).not.toBeInTheDocument()
    expect(screen.queryByText(/All correct\. Nice work/)).not.toBeInTheDocument()
    expect(summary).toHaveFocus()
    expect(screen.getByRole('link', { name: `Next lesson: ${lessons[1].title}` })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Money foundations' })).toHaveAttribute(
      'href',
      '/dashboard/learn?tab=money-foundations',
    )
  })

  it('does not complete on a partial score and hides the correct answer', async () => {
    const user = userEvent.setup()
    const value = renderLesson(lesson.id)
    await answer(user, [0])
    expect(value.completeLesson).not.toHaveBeenCalled()
    expect(screen.getByText(`${lesson.quiz.length - 1} of ${lesson.quiz.length} correct`)).toBeInTheDocument()
    expect(screen.getByText('Not quite')).toBeInTheDocument()
    expect(screen.queryByText(lesson.quiz[0].explanation)).not.toBeInTheDocument()
    expect(screen.queryByText(/\+\d+ XP/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Check answers again' })).toBeDisabled()
  })

  it('links the next lesson with the focusHeading state and moves to its title', async () => {
    const user = userEvent.setup()
    renderLesson(lesson.id)
    await answer(user)
    await user.click(screen.getByRole('link', { name: `Next lesson: ${lessons[1].title}` }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(lessons[1].title)
  })

  it('shows the save failure with the score and no XP or next lesson', async () => {
    const user = userEvent.setup()
    renderLesson(lesson.id, { saveError: 'Could not save your progress. You can keep reading and try again.' })
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await answer(user)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.queryByText(/\+\d+ XP/)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Next lesson/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Money foundations' })).toBeInTheDocument()
  })

  it('celebrates the level on the pass page once and offers Back to You on the last lesson', async () => {
    const user = userEvent.setup()
    const lastLesson = lessons[lessons.length - 1]
    const others = lessons.filter((candidate) => candidate.id !== lastLesson.id).map((candidate) => candidate.id)
    const first = makeLearnValue({ completedLessonIds: others, xp: 150 - lastLesson.xp, levelProgress: levelForXp(120) })
    const view = (value: LearnContextValue) => (
      <MemoryRouter initialEntries={[`/dashboard/learn/${lastLesson.id}`]}>
        <LearnContext.Provider value={value}>
          <Routes>
            <Route path="/dashboard/learn/:lessonId" element={<DashboardLearnLesson />} />
          </Routes>
        </LearnContext.Provider>
      </MemoryRouter>
    )
    const { rerender } = render(view(first))
    for (const [index, question] of lastLesson.quiz.entries()) {
      const radios = screen.getAllByRole('radio').filter((radio) => radio.getAttribute('name') === `quiz-${index}`)
      await user.click(radios[question.correctIndex])
    }
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.queryByText('You reached Money tree.')).not.toBeInTheDocument()
    rerender(
      view(makeLearnValue({ completedLessonIds: [...others, lastLesson.id], xp: 150, levelProgress: levelForXp(150) })),
    )
    expect(screen.getAllByText('You reached Money tree.')).toHaveLength(1)
    expect(screen.queryByRole('link', { name: /Next lesson/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to You' })).toBeInTheDocument()
  })

  it('shows Next lesson in the end card after completion, else Back to the track', () => {
    renderLesson(lesson.id, { completedLessonIds: [lesson.id] })
    expect(screen.getByRole('link', { name: 'Next lesson' })).toHaveAttribute('href', `/dashboard/learn/${lessons[1].id}`)
    expect(screen.queryByRole('link', { name: 'Go to the quiz' })).not.toBeInTheDocument()
  })

  it('keeps Back to the track in the end card when no lesson is left', () => {
    renderLesson(lesson.id, { completedLessonIds: lessons.map((candidate) => candidate.id) })
    expect(screen.queryByRole('link', { name: 'Next lesson' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Back to Money foundations' }).length).toBeGreaterThan(0)
  })

  it('shows each next action exactly once while results show, and keeps the completed chip', async () => {
    const user = userEvent.setup()
    const view = (value: LearnContextValue) => (
      <MemoryRouter initialEntries={[`/dashboard/learn/${lesson.id}`]}>
        <LearnContext.Provider value={value}>
          <Routes>
            <Route path="/dashboard/learn/:lessonId" element={<DashboardLearnLesson />} />
          </Routes>
        </LearnContext.Provider>
      </MemoryRouter>
    )
    const { rerender } = render(view(makeLearnValue()))
    await answer(user)
    rerender(view(makeLearnValue({ completedLessonIds: [lesson.id], xp: lesson.xp, levelProgress: levelForXp(lesson.xp) })))
    expect(screen.getAllByRole('link', { name: /^Next lesson/ })).toHaveLength(1)
    expect(screen.getAllByRole('link', { name: 'Back to Money foundations' })).toHaveLength(1)
    expect(screen.getByText(`Completed, ${lesson.xp} XP earned`)).toBeInTheDocument()
    expect(screen.queryByText('You finished this lesson')).not.toBeInTheDocument()
  })

  it('brings the end card back when results are not showing', () => {
    renderLesson(lesson.id, { completedLessonIds: [lesson.id] })
    expect(screen.getByText('You finished this lesson')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /^Next lesson/ })).toHaveLength(1)
  })

  it('retries saving the lesson from the results alert and clears it once saved', async () => {
    const user = userEvent.setup()
    const saveError = 'Could not save your progress. You can keep reading and try again.'
    const view = (value: LearnContextValue) => (
      <MemoryRouter initialEntries={[`/dashboard/learn/${lesson.id}`]}>
        <LearnContext.Provider value={value}>
          <Routes>
            <Route path="/dashboard/learn/:lessonId" element={<DashboardLearnLesson />} />
          </Routes>
        </LearnContext.Provider>
      </MemoryRouter>
    )
    const failing = makeLearnValue({ saveError })
    const { rerender } = render(view(failing))
    await answer(user)
    expect(failing.completeLesson).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(failing.completeLesson).toHaveBeenCalledTimes(2)
    expect(failing.completeLesson).toHaveBeenLastCalledWith(lesson.id)
    rerender(view(makeLearnValue({ completedLessonIds: [lesson.id], xp: lesson.xp, levelProgress: levelForXp(lesson.xp) })))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(`+${lesson.xp} XP`)
  })
})
