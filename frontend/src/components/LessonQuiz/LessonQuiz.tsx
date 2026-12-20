import { useEffect, useState } from 'react'

import type { Lesson, QuizQuestion } from '../../types'
import type { LevelProgress } from '../../utils/learnLevels'
import { LessonResults } from '../LessonResults/LessonResults'

const COUNT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

// Small counts read as words; larger ones fall back to digits.
const countWord = (count: number) => COUNT_WORDS[count] ?? String(count)

interface Props {
  questions: QuizQuestion[]
  onPassed: () => void
  /** Retaking a finished lesson (read once, when the quiz opens): answers are checked but nothing is saved and no XP is added. */
  practice?: boolean
  lessonXp: number
  levelProgress: LevelProgress
  reachedLevelName: string | null
  saveError: string | null
  onRetrySave: () => void
  nextLesson: Lesson | null
  trackName: string
  trackPath: string
  youPath: string
  /** Lets the page hide its own next-step card while the results block shows the same actions. */
  onResultsVisibleChange: (visible: boolean) => void
}

/** LessonQuiz checks all answers at once, calls onPassed when every answer is right, and shows the results. */
export const LessonQuiz = ({
  questions,
  onPassed,
  practice: practiceOnOpen = false,
  lessonXp,
  levelProgress,
  reachedLevelName,
  saveError,
  onRetrySave,
  nextLesson,
  trackName,
  trackPath,
  youPath,
  onResultsVisibleChange,
}: Props) => {
  // Snapshot at mount so passing a graded quiz does not flip it into practice mode mid-read; a retake switches it on.
  const [practice, setPractice] = useState(practiceOnOpen)
  const [selections, setSelections] = useState<Array<number | null>>(() => questions.map(() => null))
  const [checkedSelections, setCheckedSelections] = useState<Array<number | null> | null>(null)
  const [changedSinceCheck, setChangedSinceCheck] = useState(false)
  const [checkCount, setCheckCount] = useState(0)

  const allAnswered = selections.every((selection) => selection !== null)
  const allCorrect = questions.every((question, index) => selections[index] === question.correctIndex)
  const passedAlready = checkedSelections !== null && questions.every((question, index) => checkedSelections[index] === question.correctIndex)

  const resultsVisible = checkedSelections !== null
  useEffect(() => {
    onResultsVisibleChange(resultsVisible)
    return () => onResultsVisibleChange(false)
  }, [resultsVisible, onResultsVisibleChange])

  const select = (questionIndex: number, optionIndex: number) => {
    setChangedSinceCheck(true)
    setSelections((previous) => previous.map((value, index) => (index === questionIndex ? optionIndex : value)))
  }

  const check = () => {
    setCheckedSelections(selections)
    setChangedSinceCheck(false)
    setCheckCount((count) => count + 1)
    if (allCorrect && !practice) onPassed()
  }

  const retake = () => {
    setPractice(true)
    setSelections(questions.map(() => null))
    setCheckedSelections(null)
    setChangedSinceCheck(false)
  }

  // The prompt is the visible legend before the first check; in the results list the prompt is already shown above.
  const choices = (questionIndex: number, legendVisible = false) => {
    const question = questions[questionIndex]
    return (
      <fieldset className="space-y-2">
        <legend className={legendVisible ? 'mb-2 font-medium text-slate-900 dark:text-white' : 'sr-only'}>{question.prompt}</legend>
        {question.options.map((option, optionIndex) => {
          const selected = selections[questionIndex] === optionIndex
          // A wrong answer that was just checked keeps an amber row until the learner picks another one.
          const checkedWrong = selected && checkedSelections?.[questionIndex] === optionIndex && optionIndex !== question.correctIndex
          return (
            <label
              key={option}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-slate-800 focus-within:ring-[3px] focus-within:ring-brand-600 dark:text-gray-200 dark:focus-within:ring-brand-400 ${
                checkedWrong
                  ? 'border-amber-500 bg-amber-50 dark:border-amber-400 dark:bg-amber-400/15'
                  : selected
                    ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-950'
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
      </fieldset>
    )
  }

  const answeredCount = selections.filter((selection) => selection !== null).length

  return (
    <section aria-label="Quiz" className="space-y-5">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <h2
          id={checkedSelections === null ? 'done' : undefined}
          className="text-xl font-bold text-slate-900 dark:text-white"
        >
          {practice ? 'Practice quiz' : 'Quick quiz'}
        </h2>
        {checkedSelections === null && (
          <span className="text-sm text-slate-600 dark:text-gray-400">
            {answeredCount} of {questions.length} answered
          </span>
        )}
      </header>
      {practice && checkedSelections === null && (
        <p className="text-sm text-slate-600 dark:text-gray-400">Retake this for practice. No extra XP.</p>
      )}
      {checkedSelections === null ? (
        questions.map((question, questionIndex) => (
          <div key={question.prompt}>{choices(questionIndex, true)}</div>
        ))
      ) : (
        <LessonResults
          questions={questions}
          checkedSelections={checkedSelections}
          practice={practice}
          lessonXp={lessonXp}
          levelProgress={levelProgress}
          reachedLevelName={reachedLevelName}
          saveError={saveError}
          onRetrySave={onRetrySave}
          nextLesson={nextLesson}
          trackName={trackName}
          trackPath={trackPath}
          youPath={youPath}
          onRetake={retake}
          focusToken={checkCount}
          renderChoices={choices}
        />
      )}
      {checkedSelections === null && !allAnswered && (
        <p className="text-sm text-slate-600 dark:text-gray-400">Answer all {countWord(questions.length)} to check.</p>
      )}
      {!passedAlready && (
        <button
          type="button"
          disabled={!allAnswered || (checkedSelections !== null && !changedSinceCheck)}
          onClick={check}
          className="min-h-12 w-full rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:opacity-50 dark:bg-brand-400 dark:text-brand-950 dark:focus-visible:ring-brand-400"
        >
          {checkedSelections === null ? 'Check answers' : 'Check answers again'}
        </button>
      )}
    </section>
  )
}
