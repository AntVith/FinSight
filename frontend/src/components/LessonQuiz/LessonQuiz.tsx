import { useState } from 'react'

import type { QuizQuestion } from '../../types'

const COUNT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

// Small counts read as words; larger ones fall back to digits.
const countWord = (count: number) => COUNT_WORDS[count] ?? String(count)

interface Props {
  questions: QuizQuestion[]
  onPassed: () => void
  /** Retaking a finished lesson (read once, when the quiz opens): answers are checked but nothing is saved and no XP is added. */
  practice?: boolean
  /** XP the lesson awards on a first pass; shown with the pass status. */
  xp?: number
}

/** LessonQuiz checks all answers at once and calls onPassed when every answer is right. */
export const LessonQuiz = ({ questions, onPassed, practice: practiceOnOpen = false, xp }: Props) => {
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

  const answeredCount = selections.filter((selection) => selection !== null).length

  return (
    <section aria-label="Quiz" className="space-y-5">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{practice ? 'Practice quiz' : 'Quick quiz'}</h2>
        <span className="text-sm text-slate-600 dark:text-gray-400">
          {answeredCount} of {questions.length} answered
        </span>
      </header>
      {practice && <p className="text-sm text-slate-600 dark:text-gray-400">Retake this for practice. No extra XP.</p>}
      {questions.map((question, questionIndex) => (
        <fieldset key={question.prompt} className="space-y-2">
          <legend className="mb-2 font-medium text-slate-900 dark:text-white">{question.prompt}</legend>
          {question.options.map((option, optionIndex) => {
            const selection = selections[questionIndex]
            const selected = selection === optionIndex
            return (
              <label
                key={option}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-slate-800 focus-within:ring-[3px] focus-within:ring-brand-600 dark:text-gray-200 dark:focus-within:ring-brand-400 ${
                  selected
                    ? checked && selection !== question.correctIndex
                      ? 'border-amber-500 bg-amber-50 dark:border-amber-400 dark:bg-amber-400/15'
                      : 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-950'
                    : 'border-slate-300 hover:bg-slate-50 dark:border-gray-700 dark:hover:bg-gray-800'
                }`}
              >
                <input
                  type="radio"
                  className="size-5 accent-brand-600 dark:accent-brand-500 dark:[color-scheme:dark]"
                  name={`quiz-${questionIndex}`}
                  checked={selected}
                  onChange={() => select(questionIndex, optionIndex)}
                />
                {option}
              </label>
            )
          })}
          {checked && selections[questionIndex] !== question.correctIndex && (
            <p className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-200">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 size-4 shrink-0">
                <path fillRule="evenodd" d="M8.49 2.6a1.75 1.75 0 0 1 3.02 0l6.1 10.6A1.75 1.75 0 0 1 16.1 15.8H3.9a1.75 1.75 0 0 1-1.51-2.6L8.49 2.6ZM10 7a.75.75 0 0 1 .75.75v3a.75.75 0 0 1-1.5 0v-3A.75.75 0 0 1 10 7Zm0 6.5a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8Z" clipRule="evenodd" />
              </svg>
              <span>Not quite. Try another answer.</span>
            </p>
          )}
          {checked && selections[questionIndex] === question.correctIndex && (
            <p className="flex items-start gap-2 text-sm text-brand-800 dark:text-brand-300">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 size-4 shrink-0">
                <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.86-9.64a.75.75 0 0 0-1.22-.87l-3.2 4.48-1.9-1.9a.75.75 0 1 0-1.06 1.06l2.5 2.5a.75.75 0 0 0 1.14-.09l3.74-5.18Z" clipRule="evenodd" />
              </svg>
              <span>{question.explanation}</span>
            </p>
          )}
        </fieldset>
      ))}
      {!allAnswered && (
        <p className="text-sm text-slate-600 dark:text-gray-400">Answer all {countWord(questions.length)} to check.</p>
      )}
      <button
        type="button"
        disabled={!allAnswered}
        onClick={check}
        className="min-h-12 w-full rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:opacity-50 dark:bg-brand-400 dark:text-brand-950 dark:focus-visible:ring-brand-400"
      >
        Check answers
      </button>
      {checked && allCorrect && (
        <p role="status" className="text-brand-800 dark:text-brand-300">
          {practice
            ? 'All correct. Nice review. No extra XP.'
            : `All correct. Nice work.${xp === undefined ? '' : ` You earned ${xp} XP.`}`}
        </p>
      )}
    </section>
  )
}
