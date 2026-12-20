import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { lessons } from '../../content'
import type { QuizQuestion } from '../../types'
import { levelForXp } from '../../utils/learnLevels'
import { LessonQuiz } from './LessonQuiz'

const questions: QuizQuestion[] = [
  { prompt: 'Pick A', options: ['A', 'B'], correctIndex: 0, explanation: 'A is right.' },
  { prompt: 'Pick D', options: ['C', 'D'], correctIndex: 1, explanation: 'D is right.' },
]

type QuizProps = Parameters<typeof LessonQuiz>[0]

const renderQuiz = (overrides: Partial<QuizProps> = {}) => {
  const props: QuizProps = {
    questions,
    onPassed: vi.fn(),
    lessonXp: 10,
    levelProgress: levelForXp(10),
    reachedLevelName: null,
    saveError: null,
    onRetrySave: vi.fn(),
    nextLesson: lessons[1],
    trackName: 'Money foundations',
    trackPath: '/dashboard/learn?tab=money-foundations',
    youPath: '/dashboard/learn?tab=you',
    onResultsVisibleChange: vi.fn(),
    ...overrides,
  }
  render(
    <MemoryRouter>
      <LessonQuiz {...props} />
    </MemoryRouter>,
  )
  return props
}

describe('LessonQuiz', () => {
  it('disables checking until every question is answered', async () => {
    const user = userEvent.setup()
    renderQuiz()
    const button = screen.getByRole('button', { name: 'Check answers' })
    expect(button).toBeDisabled()
    await user.click(screen.getByLabelText('A'))
    expect(button).toBeDisabled()
  })

  it('does not pass on a wrong answer, hides the right answer and lets the learner retry', async () => {
    const user = userEvent.setup()
    const props = renderQuiz()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('C'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(props.onPassed).not.toHaveBeenCalled()
    expect(screen.getByText('1 of 2 correct')).toBeInTheDocument()
    expect(screen.getByText('Not quite')).toBeInTheDocument()
    expect(screen.getByText('Re-read the lesson text, then pick again.')).toBeInTheDocument()
    expect(screen.queryByText('D is right.')).not.toBeInTheDocument()
    expect(screen.getByText('A is right.')).toBeInTheDocument()
    expect(screen.queryByText(/\+\d+ XP/)).not.toBeInTheDocument()

    const again = screen.getByRole('button', { name: 'Check answers again' })
    expect(again).toBeDisabled()
    await user.click(screen.getByLabelText('D'))
    expect(again).toBeEnabled()
    await user.click(again)
    expect(props.onPassed).toHaveBeenCalledTimes(1)
    expect(screen.getByText('D is right.')).toBeInTheDocument()
  })

  it('shows the score, XP chip, level text and Correct tags once everything is right', async () => {
    const user = userEvent.setup()
    const props = renderQuiz()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(props.onPassed).toHaveBeenCalledTimes(1)
    const summary = screen.getByRole('status')
    expect(summary).toHaveTextContent('2 of 2 correct. Lesson complete.')
    expect(summary).toHaveTextContent('+10 XP')
    expect(summary).toHaveTextContent('Sprout')
    expect(summary).toHaveTextContent('10 XP to Seedling')
    expect(screen.getAllByText('Correct')).toHaveLength(2)
    expect(screen.getByText('A is right.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /10 XP added just now/ })).toBeInTheDocument()
  })

  it('moves focus to the focusable status summary on check', async () => {
    const user = userEvent.setup()
    renderQuiz()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    const summary = screen.getByRole('status')
    expect(summary).toHaveFocus()
    expect(summary).toHaveAttribute('tabindex', '-1')
    expect(summary).toHaveAttribute('id', 'done')
  })

  it('offers next lesson, back to the track and retake after a pass', async () => {
    const user = userEvent.setup()
    renderQuiz()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    const nextLink = screen.getByRole('link', { name: `Next lesson: ${lessons[1].title}` })
    expect(nextLink).toHaveAttribute('href', `/dashboard/learn/${lessons[1].id}`)
    expect(nextLink).toHaveTextContent('Next lesson')
    expect(nextLink.querySelector('.max-sm\\:sr-only')).toHaveTextContent(`: ${lessons[1].title}`)
    expect(screen.getByRole('link', { name: 'Back to Money foundations' })).toHaveAttribute(
      'href',
      '/dashboard/learn?tab=money-foundations',
    )
    expect(screen.getByRole('button', { name: 'Retake for practice (no XP)' })).toBeInTheDocument()
  })

  it('retake resets the quiz into practice without calling onPassed again', async () => {
    const user = userEvent.setup()
    const props = renderQuiz()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    await user.click(screen.getByRole('button', { name: 'Retake for practice (no XP)' }))
    expect(screen.getByRole('heading', { name: 'Practice quiz' })).toBeInTheDocument()
    expect(screen.getByLabelText('A')).not.toBeChecked()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(props.onPassed).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('Practice run, no XP added.')
    expect(screen.queryByText('+10 XP')).not.toBeInTheDocument()
  })

  it('in practice mode checks answers without XP, a hatched segment or onPassed', async () => {
    const user = userEvent.setup()
    const props = renderQuiz({ practice: true, levelProgress: levelForXp(20) })
    expect(screen.getByRole('heading', { name: 'Practice quiz' })).toBeInTheDocument()
    expect(screen.getByText('Retake this for practice. No extra XP.')).toBeInTheDocument()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(props.onPassed).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Nice review')
    expect(screen.getByRole('status')).toHaveTextContent('Practice run, no XP added.')
    expect(screen.queryByText(/\+\d+ XP/)).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Level progress: 0 of 40 XP to Sapling' })).toBeInTheDocument()
  })

  it('hides XP, the level bar and Next lesson when saving failed, and keeps Back to the track', async () => {
    const user = userEvent.setup()
    const props = renderQuiz({ saveError: 'Could not save your progress. You can keep reading and try again.' })
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save your progress')
    expect(screen.queryByText(/\+\d+ XP/)).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Level progress/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Next lesson/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Money foundations' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(props.onRetrySave).toHaveBeenCalledTimes(1)
  })

  it('offers Back to You instead of Next lesson on the last lesson and shows the level card', async () => {
    const user = userEvent.setup()
    renderQuiz({ nextLesson: null, levelProgress: levelForXp(150), reachedLevelName: 'Money tree' })
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.queryByRole('link', { name: /Next lesson/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to You' })).toHaveAttribute('href', '/dashboard/learn?tab=you')
    expect(screen.getAllByText('You reached Money tree.')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Review a lesson' })).toHaveAttribute('href', '/dashboard/learn?tab=money-foundations')
    expect(screen.getByText('Levels mark what you have learned. Nothing is lost if you pause.')).toBeInTheDocument()
  })

  it('has no level card without a reached level and uses only motion-safe animation classes', async () => {
    const user = userEvent.setup()
    renderQuiz({ levelProgress: levelForXp(20), reachedLevelName: 'Seedling' })
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    const card = screen.getByText('You reached Seedling.').closest('[role="status"]')
    expect(card).not.toBeNull()
    const classes = (card as HTMLElement).className.split(/\s+/)
    classes
      .filter((name) => /transition|duration|animate/.test(name))
      .forEach((name) => expect(name.startsWith('motion-safe:')).toBe(true))
    expect(card?.querySelector('.motion-safe\\:animate-level-pop')).not.toBeNull()
    const bar = screen.getByRole('img', { name: /Level progress/ })
    bar.querySelectorAll('i').forEach((segment) => {
      segment.className.split(/\s+/).filter((name) => /transition|duration|animate/.test(name)).forEach((name) => {
        expect(name.startsWith('motion-safe:')).toBe(true)
      })
    })
  })

  it('uses calm copy with no pressure words or em-dashes', async () => {
    const user = userEvent.setup()
    renderQuiz()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('C'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers again' }))
    const text = document.body.textContent ?? ''
    expect(text).not.toMatch(/streak|lose|miss|hurry|countdown|timer|—/i)
    expect(text).not.toMatch(/\bonly\b/i)
  })

  it('says Practice run, no XP added after a practice pass', async () => {
    const user = userEvent.setup()
    renderQuiz({ practice: true })
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByRole('status')).toHaveTextContent('Practice run, no XP added.')
    expect(document.body.textContent).not.toMatch(/\bonly\b/i)
  })

  it('reports when results are visible and hidden again after a retake', async () => {
    const user = userEvent.setup()
    const props = renderQuiz()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(props.onResultsVisibleChange).toHaveBeenLastCalledWith(true)
    await user.click(screen.getByRole('button', { name: 'Retake for practice (no XP)' }))
    expect(props.onResultsVisibleChange).toHaveBeenLastCalledWith(false)
  })

  it('removes the old All correct line', async () => {
    const user = userEvent.setup()
    renderQuiz()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.queryByText(/All correct/)).not.toBeInTheDocument()
  })

  it('anchors the Done step on the heading before any check', () => {
    renderQuiz({ practice: true })
    expect(screen.getByRole('heading', { name: 'Practice quiz' })).toHaveAttribute('id', 'done')
  })

  it('shows an answered counter and a hint based on the question count', async () => {
    const user = userEvent.setup()
    renderQuiz()
    expect(screen.getByText('0 of 2 answered')).toBeInTheDocument()
    expect(screen.getByText('Answer all two to check.')).toBeInTheDocument()
    await user.click(screen.getByLabelText('A'))
    expect(screen.getByText('1 of 2 answered')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    await user.click(screen.getByLabelText('D'))
    expect(screen.getByText('2 of 2 answered')).toBeInTheDocument()
    expect(screen.queryByText('Answer all two to check.')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Check answers' })).toBeEnabled()
  })

  it('falls back to digits for ten or more questions', () => {
    const many = Array.from({ length: 10 }, (_, index) => ({ ...questions[0], prompt: `Q${index}` }))
    renderQuiz({ questions: many })
    expect(screen.getByText('Answer all 10 to check.')).toBeInTheDocument()
  })

  it('marks feedback icons decorative', async () => {
    const user = userEvent.setup()
    renderQuiz()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('C'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    const icons = document.querySelectorAll('svg')
    expect(icons.length).toBeGreaterThan(0)
    icons.forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'))
  })

  it('highlights the selected option row', async () => {
    const user = userEvent.setup()
    renderQuiz()
    await user.click(screen.getByLabelText('A'))
    expect(screen.getByLabelText('A').closest('label')).toHaveClass('border-brand-600')
    expect(screen.getByLabelText('B').closest('label')).not.toHaveClass('border-brand-600')
  })

  it('shows the XP earned with the first-pass status', async () => {
    const user = userEvent.setup()
    renderQuiz({ lessonXp: 25 })
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByRole('status')).toHaveTextContent('2 of 2 correct. Lesson complete.')
    expect(screen.getByRole('status')).toHaveTextContent('+25 XP')
  })

  it('shows no extra XP with the practice pass status', async () => {
    const user = userEvent.setup()
    renderQuiz({ lessonXp: 25, practice: true })
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByRole('status')).toHaveTextContent('2 of 2 correct. Nice review.')
    expect(screen.getByRole('status')).toHaveTextContent('Practice run, no XP added.')
  })

  it('tints a wrong answer row amber after checking', async () => {
    const user = userEvent.setup()
    renderQuiz()
    await user.click(screen.getByLabelText('B'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByLabelText('B').closest('label')).toHaveClass('border-amber-500')
    expect(screen.queryByLabelText('D')).not.toBeInTheDocument()
    await user.click(screen.getByLabelText('A'))
    expect(screen.getByLabelText('A').closest('label')).not.toHaveClass('border-amber-500')
  })
})
