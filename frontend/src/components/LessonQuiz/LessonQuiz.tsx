import { useState } from 'react'

import type { QuizQuestion } from '../../types'

interface Props {
  questions: QuizQuestion[]
  onPassed: () => void
  /** Retaking a finished lesson (read once, when the quiz opens): answers are checked but nothing is saved and no XP is added. */
  practice?: boolean
}

/** LessonQuiz checks all answers at once and calls onPassed when every answer is right. */
export const LessonQuiz = ({ questions, onPassed, practice: practiceOnOpen = false }: Props) => {
  // Snapshot at mount so passing a graded quiz does not flip it into practice mode mid-read.
  const [practice] = useState(practiceOnOpen)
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
    if (allCorrect && !practice) onPassed()
  }

  return (
    <section aria-label="Quiz" className="space-y-5">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{practice ? 'Practice quiz' : 'Quick quiz'}</h2>
      {practice && <p className="text-sm text-slate-600 dark:text-gray-400">Retake this for practice. No extra XP.</p>}
      {questions.map((question, questionIndex) => (
        <fieldset key={question.prompt} className="space-y-2">
          <legend className="font-medium text-slate-900 dark:text-white">{question.prompt}</legend>
          {question.options.map((option, optionIndex) => (
            <label key={option} className="flex items-center gap-2 text-slate-800 dark:text-gray-200">
              <input
                type="radio"
                className="accent-emerald-600 dark:accent-emerald-500 dark:[color-scheme:dark]"
                name={`quiz-${questionIndex}`}
                checked={selections[questionIndex] === optionIndex}
                onChange={() => select(questionIndex, optionIndex)}
              />
              {option}
            </label>
          ))}
          {checked && selections[questionIndex] !== question.correctIndex && (
            <p className="text-sm text-amber-800 dark:text-amber-200">Not quite. Try another answer.</p>
          )}
          {checked && selections[questionIndex] === question.correctIndex && (
            <p className="text-sm text-emerald-800 dark:text-emerald-300">{question.explanation}</p>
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
      {checked && allCorrect && <p role="status" className="text-emerald-800 dark:text-emerald-300">{practice ? 'All correct. Nice review.' : 'All correct. Nice work.'}</p>}
    </section>
  )
}
