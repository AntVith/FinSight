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
})
