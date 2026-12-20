import { useEffect, useState } from 'react'

import type { Lesson, QuizQuestion } from '../../types'
import { FOCUS_RING } from '../../utils/focusRing'
import type { LevelProgress } from '../../utils/learnLevels'
import { LessonResults } from '../LessonResults/LessonResults'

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

  const choices = (questionIndex: number) => {
    const question = questions[questionIndex]
    return (
      <fieldset className="space-y-2">
        <legend className="sr-only">{question.prompt}</legend>
        {question.options.map((option, optionIndex) => (
          <label key={option} className="flex min-h-11 items-center gap-2 text-slate-800 dark:text-gray-200">
            <input
              type="radio"
              className={`accent-brand-600 dark:accent-brand-500 dark:[color-scheme:dark] ${FOCUS_RING}`}
              name={`quiz-${questionIndex}`}
              checked={selections[questionIndex] === optionIndex}
              onChange={() => select(questionIndex, optionIndex)}
            />
            {option}
          </label>
        ))}
      </fieldset>
    )
  }

  return (
    <section aria-label="Quiz" className="max-w-prose space-y-5">
      <h2 id={checkedSelections === null ? 'done' : undefined} className="text-lg font-semibold text-slate-900 dark:text-white">
        {practice ? 'Practice quiz' : 'Quick quiz'}
      </h2>
      {practice && checkedSelections === null && (
        <p className="text-sm text-slate-600 dark:text-gray-400">Retake this for practice. No extra XP.</p>
      )}
      {checkedSelections === null ? (
        questions.map((question, questionIndex) => (
          <div key={question.prompt} className="space-y-2">
            <p className="font-medium text-slate-900 dark:text-white">{question.prompt}</p>
            {choices(questionIndex)}
          </div>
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
      {!passedAlready && (
        <button
          type="button"
          disabled={!allAnswered || (checkedSelections !== null && !changedSinceCheck)}
          onClick={check}
          className={`min-h-11 rounded-lg bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800 disabled:opacity-50 ${FOCUS_RING}`}
        >
          {checkedSelections === null ? 'Check answers' : 'Check answers again'}
        </button>
      )}
    </section>
  )
}
