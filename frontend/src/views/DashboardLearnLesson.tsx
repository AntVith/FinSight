import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'

import { CalculatorPanel } from '../components/CalculatorPanel/CalculatorPanel'
import { LessonHeader } from '../components/LessonHeader/LessonHeader'
import { LessonQuiz } from '../components/LessonQuiz/LessonQuiz'
import { lessons, renderLessonBody } from '../content'
import { useLearn } from '../context/LearnContext'

const CALCULATOR_BY_LESSON: Record<string, 'budget' | 'growth'> = {
  'budget-50-30-20': 'budget',
  'compound-interest': 'growth',
}

export const DashboardLearnLesson = () => {
  const { lessonId } = useParams<{ lessonId: string }>()
  const { status, completedLessonIds, profile, levelProgress, saveError, completeLesson, reload } = useLearn()
  const lesson = lessons.find((candidate) => candidate.id === lessonId)
  const location = useLocation()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const levelAtOpen = useRef<string | null>(null)
  const [reachedLevelName, setReachedLevelName] = useState<string | null>(null)

  // Celebrate a level change once, only after a pass on this page; later reloads of progress stay quiet.
  useEffect(() => {
    if (status !== 'ready') return
    // The first ready level is the baseline; the loading seed is not a real level.
    if (levelAtOpen.current === null) {
      levelAtOpen.current = levelProgress.level.id
      return
    }
    if (levelProgress.level.id === levelAtOpen.current) return
    setReachedLevelName(levelProgress.level.name)
    levelAtOpen.current = levelProgress.level.id
  }, [status, levelProgress.level.id, levelProgress.level.name])

  // Move focus to the title only when the caller asked for it (in-app navigation), not on deep links or reloads.
  const focusHeading = (location.state as { focusHeading?: boolean } | null)?.focusHeading === true
  useEffect(() => {
    if (focusHeading) headingRef.current?.focus()
  }, [focusHeading, lessonId])

  if (!lesson) {
    return (
      <div className="space-y-3">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold text-slate-900 focus:outline-none dark:text-white">We could not find that lesson</h1>
        <Link to="/dashboard/learn" className="text-brand-700 dark:text-brand-300 underline">
          Back to Learn
        </Link>
      </div>
    )
  }

  const completed = completedLessonIds.includes(lesson.id)
  const calculator = CALCULATOR_BY_LESSON[lesson.id]

  return (
    <article className="space-y-6">
      <LessonHeader lesson={lesson} completed={completed} headingRef={headingRef} />

      {status === 'loading' && <p role="status">Loading your progress…</p>}
      {status === 'error' && (
        <p role="alert" className="rounded-md bg-amber-50 p-3 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
          We could not load your saved progress, so completion may not be remembered.{' '}
          <button type="button" onClick={reload} className="underline">
            Try again
          </button>
        </p>
      )}
      {saveError && (
        <p role="alert" className="rounded-md bg-amber-50 p-3 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
          {saveError}
        </p>
      )}

      <div id="read" className="max-w-prose space-y-4 text-base leading-[1.7] text-slate-800 sm:text-[17px] dark:text-gray-200">
        {renderLessonBody(lesson).map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      {calculator && <CalculatorPanel kind={calculator} incomeBand={profile.monthly_income_band} />}

      {completed && (
        <p role="status" className="text-brand-800 dark:text-brand-300">
          Lesson completed. You earned {lesson.xp} XP.
        </p>
      )}
      {reachedLevelName && (
        <p
          role="status"
          className="rounded-md bg-brand-50 p-3 font-medium text-brand-900 motion-safe:transition-transform motion-safe:duration-500 starting:motion-safe:scale-95 dark:bg-brand-400/10 dark:text-brand-200"
        >
          You reached {reachedLevelName}.
        </p>
      )}
      <div className="flex max-w-prose flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-white p-4 dark:border-gray-600 dark:bg-gray-900">
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">Ready to check what you learned?</p>
          <p className="text-[13px] text-slate-600 dark:text-gray-400">
            {lesson.quiz.length} {lesson.quiz.length === 1 ? 'question' : 'questions'}. Take your time.
          </p>
        </div>
        <a
          href="#quiz"
          className="inline-flex min-h-11 items-center rounded-lg bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800 max-sm:w-full max-sm:justify-center"
        >
          Go to the quiz
        </a>
      </div>

      <div id="quiz" className="scroll-mt-4">
        {status !== 'loading' && (
          <LessonQuiz
            key={lesson.id}
            questions={lesson.quiz}
            practice={completed}
            onPassed={() => void completeLesson(lesson.id)}
          />
        )}
      </div>

      <footer id="sources" className="scroll-mt-4 max-w-prose text-sm text-slate-600 dark:text-gray-400">
        <p>Sources</p>
        <ul>
          {lesson.sources.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-brand-700 dark:text-brand-300 underline">
                {source.label}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </article>
  )
}
