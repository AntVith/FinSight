import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { QuizQuestion } from '../../types'
import { LessonQuiz } from './LessonQuiz'

const questions: QuizQuestion[] = [
  { prompt: 'Pick A', options: ['A', 'B'], correctIndex: 0, explanation: 'A is right.' },
  { prompt: 'Pick D', options: ['C', 'D'], correctIndex: 1, explanation: 'D is right.' },
]

describe('LessonQuiz', () => {
  it('disables checking until every question is answered', async () => {
    const user = userEvent.setup()
    render(<LessonQuiz questions={questions} onPassed={vi.fn()} />)
    const button = screen.getByRole('button', { name: 'Check answers' })
    expect(button).toBeDisabled()
    await user.click(screen.getByLabelText('A'))
    expect(button).toBeDisabled()
  })

  it('does not pass on a wrong answer and lets the learner retry', async () => {
    const user = userEvent.setup()
    const onPassed = vi.fn()
    render(<LessonQuiz questions={questions} onPassed={onPassed} />)
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('C'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(onPassed).not.toHaveBeenCalled()
    expect(screen.getByText('Not quite. Try another answer.')).toBeInTheDocument()
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(onPassed).toHaveBeenCalledTimes(1)
  })

  it('calls onPassed once when all answers are correct', async () => {
    const user = userEvent.setup()
    const onPassed = vi.fn()
    render(<LessonQuiz questions={questions} onPassed={onPassed} />)
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(onPassed).toHaveBeenCalledTimes(1)
    expect(screen.getByText('A is right.')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('All correct')
  })

  it('in practice mode checks answers without calling onPassed', async () => {
    const user = userEvent.setup()
    const onPassed = vi.fn()
    render(<LessonQuiz questions={questions} onPassed={onPassed} practice />)
    expect(screen.getByRole('heading', { name: 'Practice quiz' })).toBeInTheDocument()
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByText(/All correct/)).toBeInTheDocument()
    expect(onPassed).not.toHaveBeenCalled()
  })

  it('shows an answered counter and a hint based on the question count', async () => {
    const user = userEvent.setup()
    render(<LessonQuiz questions={questions} onPassed={vi.fn()} />)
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
    render(<LessonQuiz questions={many} onPassed={vi.fn()} />)
    expect(screen.getByText('Answer all 10 to check.')).toBeInTheDocument()
  })

  it('marks feedback icons decorative', async () => {
    const user = userEvent.setup()
    const { container } = render(<LessonQuiz questions={questions} onPassed={vi.fn()} />)
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('C'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    const icons = container.querySelectorAll('svg')
    expect(icons).toHaveLength(2)
    icons.forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'))
  })

  it('highlights the selected option row', async () => {
    const user = userEvent.setup()
    render(<LessonQuiz questions={questions} onPassed={vi.fn()} />)
    await user.click(screen.getByLabelText('A'))
    expect(screen.getByLabelText('A').closest('label')).toHaveClass('border-brand-600')
    expect(screen.getByLabelText('B').closest('label')).not.toHaveClass('border-brand-600')
  })

  it('shows the XP earned with the first-pass status', async () => {
    const user = userEvent.setup()
    render(<LessonQuiz questions={questions} onPassed={vi.fn()} xp={25} />)
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByRole('status')).toHaveTextContent('All correct. Nice work. You earned 25 XP.')
  })

  it('shows no extra XP with the practice pass status', async () => {
    const user = userEvent.setup()
    render(<LessonQuiz questions={questions} onPassed={vi.fn()} xp={25} practice />)
    await user.click(screen.getByLabelText('A'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByRole('status')).toHaveTextContent('All correct. Nice review. No extra XP.')
  })

  it('tints a wrong answer row amber after checking', async () => {
    const user = userEvent.setup()
    render(<LessonQuiz questions={questions} onPassed={vi.fn()} />)
    await user.click(screen.getByLabelText('B'))
    await user.click(screen.getByLabelText('D'))
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(screen.getByLabelText('B').closest('label')).toHaveClass('border-amber-500')
    expect(screen.getByLabelText('D').closest('label')).not.toHaveClass('border-amber-500')
  })
})
