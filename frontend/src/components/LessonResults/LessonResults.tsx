import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

import type { Lesson, QuizQuestion } from '../../types'
import { FOCUS_RING } from '../../utils/focusRing'
import type { LevelProgress } from '../../utils/learnLevels'
import { LearnContinueButton } from '../LearnContinueButton/LearnContinueButton'
import { LevelIcon } from '../LevelIcon/LevelIcon'

interface Props {
  questions: QuizQuestion[]
  /** Answers as they were when "Check answers" was pressed; later edits do not change the summary. */
  checkedSelections: Array<number | null>
  /** Practice runs add no XP and show an unchanged level bar. */
  practice: boolean
  lessonXp: number
  levelProgress: LevelProgress
  /** Set only on the page that just saw the level change, so reloads never celebrate. */
  reachedLevelName: string | null
  saveError: string | null
  onRetrySave: () => void
  nextLesson: Lesson | null
  trackName: string
  trackPath: string
  youPath: string
  onRetake: () => void
  /** Changes on every check so focus and scroll move to the summary each time. */
  focusToken: number
  /** Renders the answer options for a question that still needs another try. */
  renderChoices: (questionIndex: number) => ReactNode
}

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true">
    <path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** LessonResults shows the score, XP and level, per-question review and next actions after a quiz check. */
export const LessonResults = ({
  questions,
  checkedSelections,
  practice,
  lessonXp,
  levelProgress,
  reachedLevelName,
  saveError,
  onRetrySave,
  nextLesson,
  trackName,
  trackPath,
  youPath,
  onRetake,
  focusToken,
  renderChoices,
}: Props) => {
  const summaryRef = useRef<HTMLDivElement>(null)
  const correctFlags = questions.map((question, index) => checkedSelections[index] === question.correctIndex)
  const correctCount = correctFlags.filter(Boolean).length
  const total = questions.length
  const wrongCount = total - correctCount
  const passed = wrongCount === 0
  const saveFailed = passed && !practice && saveError !== null
  const earnedXp = passed && !practice && !saveFailed

  useEffect(() => {
    const summary = summaryRef.current
    if (!summary) return
    summary.focus()
    summary.scrollIntoView?.({ block: 'nearest' })
  }, [focusToken])

  const { level, next, xp, fractionToNext } = levelProgress
  const levelSpan = next ? next.minXp - level.minXp : 0
  const baseXp = earnedXp ? Math.max(level.minXp, xp - lessonXp) : xp
  const baseFraction = next ? (baseXp - level.minXp) / levelSpan : 1
  const addedFraction = earnedXp && next ? Math.max(0, fractionToNext - baseFraction) : 0
  const percent = (fraction: number) => `${Math.round(fraction * 100)}%`
  const showLevelBar = passed && !saveFailed
  // A level-up that lands exactly on the threshold has no progress into the new level yet, so say so instead of "0 of N XP".
  const justReachedLevel = earnedXp && reachedLevelName !== null && xp === level.minXp

  const heading = !passed
    ? `${correctCount} of ${total} correct`
    : saveFailed
      ? `${correctCount} of ${total} correct`
      : practice
        ? `${correctCount} of ${total} correct. Nice review.`
        : `${correctCount} of ${total} correct. Lesson complete.`

  return (
    <section aria-label="Quiz results" className="space-y-3">
      <div
        ref={summaryRef}
        id="done"
        role="status"
        tabIndex={-1}
        className="grid gap-4 rounded-2xl border border-slate-300 bg-white p-4 focus:outline-none focus-visible:outline-3 focus-visible:outline-brand-500 sm:grid-cols-[auto_1fr] sm:items-center dark:border-gray-600 dark:bg-gray-900"
      >
        <div
          aria-hidden="true"
          className={`grid size-[72px] place-items-center rounded-full border-[6px] text-xl font-bold text-slate-900 dark:text-white ${
            passed ? 'border-brand-600 dark:border-brand-400' : 'border-amber-600 dark:border-amber-500'
          }`}
        >
          {correctCount}/{total}
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-semibold text-slate-900 dark:text-white">{heading}</h3>
          {!passed && (
            <p className="text-sm text-slate-600 dark:text-gray-400">
              Fix {wrongCount === 1 ? 'the one' : 'the ones'} marked below and check again.
              {practice ? '' : ' Your XP is added when all answers are right.'}
            </p>
          )}
          {saveFailed && (
            <p className="text-sm text-slate-600 dark:text-gray-400">Your answers are right, but we could not save this lesson yet.</p>
          )}
          {earnedXp && (
            <p className="text-sm text-slate-600 dark:text-gray-400">
              You earned{' '}
              <span className="inline-flex rounded-full bg-brand-50 px-3 py-0.5 text-[13px] font-semibold text-brand-900 dark:bg-brand-400/10 dark:text-brand-200">
                +{lessonXp} XP
              </span>
            </p>
          )}
          {passed && practice && <p className="text-sm text-slate-600 dark:text-gray-400">Practice run, no XP added.</p>}
          {showLevelBar && (
            <div className="space-y-1.5 text-[13px] text-slate-700 dark:text-gray-300">
              <div className="flex flex-wrap justify-between gap-x-2">
                <span>
                  <b>{level.name}</b>
                  {justReachedLevel ? ' · just reached' : next ? ` · ${xp - level.minXp} of ${levelSpan} XP` : ` · ${xp} XP`}
                </span>
                <span>{next ? `${next.minXp - xp} XP to ${next.name}` : 'Top level reached'}</span>
              </div>
              <div
                role="img"
                aria-label={
                  justReachedLevel
                    ? `Level progress: ${level.name} just reached, ${levelSpan} XP to ${next?.name}`
                    : next
                    ? `Level progress: ${xp - level.minXp} of ${levelSpan} XP to ${next.name}${addedFraction > 0 ? `, ${lessonXp} XP added just now` : ''}`
                    : 'Level progress: top level reached'
                }
                className="flex h-2.5 overflow-hidden rounded-full border border-slate-300 bg-slate-100 dark:border-gray-600 dark:bg-gray-800"
              >
                <i
                  className="block h-full bg-brand-600 motion-safe:transition-[width] motion-safe:duration-500 dark:bg-brand-400"
                  style={{ width: percent(next ? baseFraction : 1) }}
                />
                {addedFraction > 0 && (
                  <i
                    className="block h-full bg-[repeating-linear-gradient(135deg,var(--color-brand-700)_0_4px,var(--color-brand-200)_4px_8px)] motion-safe:transition-[width] motion-safe:duration-500 dark:bg-[repeating-linear-gradient(135deg,var(--color-brand-400)_0_4px,var(--color-brand-900)_4px_8px)]"
                    style={{ width: percent(addedFraction) }}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {saveFailed && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-600 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500 dark:bg-amber-400/15 dark:text-amber-200"
        >
          <span>{saveError}</span>
          <button
            type="button"
            onClick={onRetrySave}
            className={`min-h-11 rounded-lg border border-amber-700 px-3 font-semibold hover:bg-amber-100 dark:hover:bg-amber-400/20 ${FOCUS_RING}`}
          >
            Try again
          </button>
        </div>
      )}

      {showLevelBar && reachedLevelName && (
        <div
          role="status"
          className="flex items-center gap-4 rounded-2xl border-2 border-brand-600 bg-brand-50 p-4 dark:border-brand-400 dark:bg-brand-400/10"
        >
          <span className="flex-none motion-safe:animate-level-pop">
            <LevelIcon levelId={level.id} size={72} />
          </span>
          <div>
            <p className="text-xl font-semibold text-brand-900 dark:text-brand-200">You reached {reachedLevelName}.</p>
            <p className="text-[13px] text-slate-700 dark:text-gray-300">Levels mark what you have learned. Nothing is lost if you pause.</p>
          </div>
        </div>
      )}

      <ol className="list-none space-y-2.5 p-0">
        {questions.map((question, index) => {
          const correct = correctFlags[index]
          const answerIndex = checkedSelections[index]
          const answer = answerIndex === null ? '' : question.options[answerIndex]
          return (
            <li
              key={question.prompt}
              className={`rounded-xl border border-slate-300 border-l-[6px] bg-white p-3.5 dark:border-gray-600 dark:bg-gray-900 ${
                correct ? 'border-l-brand-600 dark:border-l-brand-400' : 'border-l-amber-600 dark:border-l-amber-500'
              }`}
            >
              <p className="font-semibold text-slate-900 dark:text-white">
                {index + 1}. {question.prompt}
              </p>
              <p className="mt-1.5 flex items-start gap-2 text-[15px] text-slate-800 dark:text-gray-200">
                {correct ? (
                  <span className="inline-flex flex-none items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-[13px] font-semibold text-brand-900 dark:bg-brand-400/10 dark:text-brand-200">
                    <CheckIcon />
                    Correct
                  </span>
                ) : (
                  <span className="inline-flex flex-none items-center rounded-full border border-amber-600 bg-amber-50 px-2.5 py-0.5 text-[13px] font-semibold text-amber-900 dark:border-amber-500 dark:bg-amber-400/15 dark:text-amber-200">
                    Not quite
                  </span>
                )}
                <span>{answer}</span>
              </p>
              {correct ? (
                <p className="mt-1.5 text-sm text-slate-600 dark:text-gray-400">{question.explanation}</p>
              ) : (
                <div className="mt-1.5 space-y-2">
                  <p className="text-sm text-slate-600 dark:text-gray-400">Re-read the lesson text, then pick again.</p>
                  {renderChoices(index)}
                </div>
              )}
            </li>
          )
        })}
      </ol>

      {passed && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          {!saveFailed && nextLesson && (
            <LearnContinueButton
              to={`/dashboard/learn/${nextLesson.id}`}
              label="Next lesson"
              labelSuffix={`: ${nextLesson.title}`}
              state={{ focusHeading: true }}
            />
          )}
          {!saveFailed && !nextLesson && <LearnContinueButton to={youPath} label="Back to You" />}
          {nextLesson || saveFailed ? (
            <LearnContinueButton to={trackPath} label={`Back to ${trackName}`} variant={saveFailed ? 'primary' : 'outline'} />
          ) : (
            <LearnContinueButton to={trackPath} label="Review a lesson" variant="outline" />
          )}
          {!saveFailed && (
            <button
              type="button"
              onClick={onRetake}
              className={`min-h-11 rounded-lg px-2 text-sm text-brand-900 underline dark:text-brand-200 ${FOCUS_RING}`}
            >
              {practice ? 'Retake again' : 'Retake for practice (no XP)'}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
