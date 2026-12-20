import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { CalculatorPanel } from '../components/CalculatorPanel/CalculatorPanel'
import { LevelIcon } from '../components/LevelIcon/LevelIcon'
import { LessonQuiz } from '../components/LessonQuiz/LessonQuiz'
import { LEARN_DISCLAIMER, lessonStamp, lessons, renderLessonBody, tracks } from '../content'
import { useLearn } from '../context/LearnContext'
import type { LearnLevel } from '../utils/learnLevels'
import { learnTabPath, trackSlug } from '../utils/learnTabs'

const CALCULATOR_BY_LESSON: Record<string, 'budget' | 'growth'> = {
  'budget-50-30-20': 'budget',
  'compound-interest': 'growth',
}

export const DashboardLearnLesson = () => {
  const { lessonId } = useParams<{ lessonId: string }>()
  const { status, completedLessonIds, profile, levelProgress, saveError, completeLesson, reload } = useLearn()
  const lesson = lessons.find((candidate) => candidate.id === lessonId)
  const levelAtOpen = useRef<string | null>(null)
  const [reachedLevelName, setReachedLevelName] = useState<string | null>(null)
  const [reachedLevelId, setReachedLevelId] = useState<LearnLevel['id'] | null>(null)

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
    setReachedLevelId(levelProgress.level.id)
    levelAtOpen.current = levelProgress.level.id
  }, [status, levelProgress.level.id, levelProgress.level.name])

  if (!lesson) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">We could not find that lesson</h1>
        <Link to="/dashboard/learn" className="text-brand-700 dark:text-brand-300 underline">
          Back to Learn
        </Link>
      </div>
    )
  }

  const completed = completedLessonIds.includes(lesson.id)
  const calculator = CALCULATOR_BY_LESSON[lesson.id]

  const trackTitle = tracks.find((track) => track.id === lesson.track)?.title ?? 'Back to Learn'
  const questionCount = lesson.quiz.length

  return (
    <article className="mx-auto max-w-[720px] space-y-6">
      <nav aria-label="Breadcrumb">
        <Link
          to={learnTabPath(trackSlug(lesson.track))}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300"
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M13 4l-6 6 6 6" />
          </svg>
          {trackTitle}
        </Link>
      </nav>
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold text-slate-900 dark:text-white">{lesson.title}</h1>
        <ul className="flex flex-wrap gap-2 text-[13px]">
          <li className="rounded-full bg-brand-50 px-3 py-0.5 font-semibold text-brand-900 dark:bg-brand-400/10 dark:text-brand-200">
            {lesson.xp} XP
          </li>
          <li className="rounded-full bg-slate-100 px-3 py-0.5 text-slate-600 dark:bg-white/10 dark:text-gray-400">
            {questionCount} quiz questions
          </li>
          <li className="rounded-full bg-slate-100 px-3 py-0.5 text-slate-600 dark:bg-white/10 dark:text-gray-400">
            {lessonStamp(lesson)}
          </li>
        </ul>
      </header>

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

      <div data-testid="lesson-body" className="space-y-4 text-[17px] leading-[1.75] text-slate-800 dark:text-gray-200">
        {renderLessonBody(lesson).map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <p className="text-sm text-slate-600 dark:text-gray-400">{LEARN_DISCLAIMER}</p>

      {calculator && <CalculatorPanel kind={calculator} incomeBand={profile.monthly_income_band} />}

      {completed && (
        <p role="status" className="text-brand-800 dark:text-brand-300">
          Lesson completed. You earned {lesson.xp} XP.
        </p>
      )}
      {reachedLevelName && (
        <div
          role="status"
          className="flex items-center gap-4 rounded-xl border-2 border-brand-600 bg-white p-4 dark:border-brand-400 dark:bg-white/5"
        >
          {reachedLevelId && (
            <span className="flex-none motion-safe:animate-level-pop">
              <LevelIcon levelId={reachedLevelId} size={56} />
            </span>
          )}
          <p className="font-semibold text-brand-900 [overflow-wrap:anywhere] dark:text-brand-200">
            You reached {reachedLevelName}.
          </p>
        </div>
      )}
      {status !== 'loading' && (
        <LessonQuiz
          key={lesson.id}
          questions={lesson.quiz}
          practice={completed}
          xp={lesson.xp}
          onPassed={() => void completeLesson(lesson.id)}
        />
      )}

      <footer className="text-sm text-slate-600 dark:text-gray-400">
        <p className="font-medium">Sources</p>
        <ul>
          {lesson.sources.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-brand-700 dark:text-brand-300 underline">
                {source.label}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </article>
  )
}
