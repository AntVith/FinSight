import { useState } from 'react'

import type { QuizQuestion } from '../../types'

interface Props {
  questions: QuizQuestion[]
  onPassed: () => void
}

/** LessonQuiz checks all answers at once and calls onPassed when every answer is right. */
export const LessonQuiz = ({ questions, onPassed }: Props) => {
  const [selections, setSelections] = useState<Array<number | null>>(() => questions.map(() => null))
  const [checked, setChecked] = useState(false)

  const allAnswered = selections.every((selection) => selection !== null)
  const allCorrect = questions.every((question, index) => selections[index] === question.correctIndex)

  const select = (questionIndex: number, optionIndex: number) => {
    setChecked(false)
    setSelections((previous) => previous.map((value, index) => (index === questionIndex ? optionIndex : value)))
  }

  const check = () => {
    setChecked(true)
    if (allCorrect) onPassed()
  }

  return (
    <section aria-label="Quiz" className="space-y-5">
      <h2 className="text-lg font-semibold text-slate-900">Quick quiz</h2>
      {questions.map((question, questionIndex) => (
        <fieldset key={question.prompt} className="space-y-2">
          <legend className="font-medium text-slate-900">{question.prompt}</legend>
          {question.options.map((option, optionIndex) => (
            <label key={option} className="flex items-center gap-2 text-slate-800">
              <input
                type="radio"
                name={`quiz-${questionIndex}`}
                checked={selections[questionIndex] === optionIndex}
                onChange={() => select(questionIndex, optionIndex)}
              />
              {option}
            </label>
          ))}
          {checked && selections[questionIndex] !== question.correctIndex && (
            <p className="text-sm text-amber-800">Not quite. Try another answer.</p>
          )}
          {checked && selections[questionIndex] === question.correctIndex && (
            <p className="text-sm text-emerald-800">{question.explanation}</p>
          )}
        </fieldset>
      ))}
      <button
        type="button"
        disabled={!allAnswered}
        onClick={check}
        className="rounded-md bg-emerald-600 px-4 py-2 text-white disabled:opacity-50"
      >
        Check answers
      </button>
      {checked && allCorrect && <p role="status" className="text-emerald-800">All correct. Nice work.</p>}
    </section>
  )
}
