import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'

import { CalculatorPanel } from '../components/CalculatorPanel/CalculatorPanel'
import { LearnContinueButton } from '../components/LearnContinueButton/LearnContinueButton'
import { LessonProgressSteps } from '../components/LessonProgressSteps/LessonProgressSteps'
import { LessonQuiz } from '../components/LessonQuiz/LessonQuiz'
import { disclaimerFor, lessonStamp, lessons, professionalNoteFor, renderLessonBody, tracks } from '../content'
import { useLearn } from '../context/LearnContext'
import { FOCUS_RING } from '../utils/focusRing'
import { YOU_TAB, learnTabPath, nextLessonAfter, trackSlug } from '../utils/learnTabs'

const CALCULATOR_BY_LESSON: Record<string, 'budget' | 'growth' | 'payoff'> = {
  'budget-50-30-20': 'budget',
  'compound-interest': 'growth',
  'debt-payoff-order': 'payoff',
}

const chipAccent = 'rounded-full bg-brand-50 px-3 py-0.5 font-semibold text-brand-900 dark:bg-brand-400/10 dark:text-brand-200'
const chipNeutral = 'rounded-full bg-slate-100 px-3 py-0.5 text-slate-600 dark:bg-white/10 dark:text-gray-400'

export const DashboardLearnLesson = () => {
  const { lessonId } = useParams<{ lessonId: string }>()
  const { status, completedLessonIds, profile, levelProgress, saveError, completeLesson, reload } = useLearn()
  const lesson = lessons.find((candidate) => candidate.id === lessonId)
  const location = useLocation()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const levelAtOpen = useRef<string | null>(null)
  // Tied to a lesson id so a celebration from one lesson never shows on the next one.
  const [reachedLevel, setReachedLevel] = useState<{ lessonId: string | undefined; name: string } | null>(null)
  const [resultsShowing, setResultsShowing] = useState(false)
  const [passedLessonId, setPassedLessonId] = useState<string | null>(null)

  // Celebrate a level change once, only after a pass on this page; later reloads of progress stay quiet.
  useEffect(() => {
    if (status !== 'ready') return
    // The first ready level is the baseline; the loading seed is not a real level.
    if (levelAtOpen.current === null) {
      levelAtOpen.current = levelProgress.level.id
      return
    }
    if (levelProgress.level.id === levelAtOpen.current) return
    setReachedLevel({ lessonId, name: levelProgress.level.name })
    levelAtOpen.current = levelProgress.level.id
  }, [status, lessonId, levelProgress.level.id, levelProgress.level.name])

  // Move focus to the title only when the caller asked for it (in-app navigation), not on deep links or reloads.
  const focusHeading = (location.state as { focusHeading?: boolean } | null)?.focusHeading === true
  useEffect(() => {
    if (focusHeading) headingRef.current?.focus()
  }, [focusHeading, lessonId])

  if (!lesson) {
    return (
      <div className="space-y-3">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold text-slate-900 focus:outline-none dark:text-white">We could not find that lesson</h1>
        <Link to="/dashboard/learn" className={`inline-flex min-h-11 items-center text-brand-700 underline dark:text-brand-300 ${FOCUS_RING}`}>
          Back to Learn
        </Link>
      </div>
    )
  }

  const completed = completedLessonIds.includes(lesson.id)
  const calculator = CALCULATOR_BY_LESSON[lesson.id]
  const professionalNote = professionalNoteFor(lesson)
  const trackName = tracks.find((track) => track.id === lesson.track)?.title ?? 'Back to Learn'
  const questionCount = lesson.quiz.length
  const reachedLevelName = reachedLevel?.lessonId === lesson.id ? reachedLevel.name : null
  const nextLesson = nextLessonAfter(lesson, completedLessonIds)
  const trackPath = learnTabPath(trackSlug(lesson.track))
  // The quiz shows the save failure next to the score once a pass was attempted here.
  const quizShowsSaveError = passedLessonId === lesson.id

  return (
    <article className="mx-auto max-w-[720px] space-y-6">
      <nav aria-label="Breadcrumb">
        <Link
          to={trackPath}
          className={`inline-flex min-h-11 items-center gap-1 rounded-sm text-sm font-medium text-brand-700 hover:underline dark:text-brand-300 ${FOCUS_RING}`}
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M13 4l-6 6 6 6" />
          </svg>
          {trackName}
        </Link>
      </nav>
      <header className="space-y-3">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-semibold text-slate-900 focus:outline-none dark:text-white"
        >
          {lesson.title}
        </h1>
        <ul className="flex flex-wrap items-center gap-2 text-[13px]">
          <li className={chipAccent}>{completed ? `Completed, ${lesson.xp} XP earned` : `${lesson.xp} XP`}</li>
          <li className={chipNeutral}>
            {questionCount} quiz {questionCount === 1 ? 'question' : 'questions'}
          </li>
          <li className={chipNeutral}>{lessonStamp(lesson)}</li>
          <li>
            <a
              href="#sources"
              className={`inline-flex min-h-11 items-center rounded-sm px-1 font-medium text-brand-700 underline dark:text-brand-300 ${FOCUS_RING}`}
            >
              Sources ({lesson.sources.length})
            </a>
          </li>
        </ul>
        <LessonProgressSteps completed={completed} />
      </header>

      {status === 'loading' && <p role="status">Loading your progress…</p>}
      {status === 'error' && (
        <p role="alert" className="rounded-md bg-amber-50 p-3 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
          We could not load your saved progress, so completion may not be remembered.{' '}
          <button type="button" onClick={reload} className={`inline-flex min-h-11 items-center underline ${FOCUS_RING}`}>
            Try again
          </button>
        </p>
      )}
      {saveError && !quizShowsSaveError && (
        <p role="alert" className="rounded-md bg-amber-50 p-3 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
          {saveError}
        </p>
      )}

      <div id="read" data-testid="lesson-body" className="space-y-4 text-[17px] leading-[1.75] text-slate-800 dark:text-gray-200">
        {renderLessonBody(lesson).map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <p className="text-sm text-slate-600 dark:text-gray-400">{disclaimerFor(lesson)}</p>
      {professionalNote && (
        <p
          data-testid="professional-note"
          className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-gray-300"
        >
          {professionalNote}
        </p>
      )}

      {calculator && <CalculatorPanel kind={calculator} incomeBand={profile.monthly_income_band} />}

      {!resultsShowing && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white p-4 dark:border-gray-600 dark:bg-white/5">
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">
              {completed ? 'You finished this lesson' : 'Ready to check what you learned?'}
            </p>
            <p className="text-[13px] text-slate-600 dark:text-gray-400">
              {completed
                ? 'The practice quiz below stays open any time.'
                : `${questionCount} ${questionCount === 1 ? 'question' : 'questions'}. Take your time.`}
            </p>
          </div>
          {completed ? (
            nextLesson ? (
              <LearnContinueButton to={`/dashboard/learn/${nextLesson.id}`} label="Next lesson" state={{ focusHeading: true }} />
            ) : (
              <LearnContinueButton to={trackPath} label={`Back to ${trackName}`} />
            )
          ) : (
            <a
              href="#quiz"
              className={`inline-flex min-h-11 items-center rounded-md bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700 max-sm:w-full max-sm:justify-center dark:bg-brand-400 dark:text-brand-950 dark:hover:bg-brand-300 ${FOCUS_RING}`}
            >
              Go to the quiz
            </a>
          )}
        </div>
      )}

      <div id="quiz" className="scroll-mt-4">
        {status !== 'loading' && (
          <LessonQuiz
            key={lesson.id}
            questions={lesson.quiz}
            practice={completed}
            onPassed={() => {
              setPassedLessonId(lesson.id)
              void completeLesson(lesson.id)
            }}
            lessonXp={lesson.xp}
            levelProgress={levelProgress}
            reachedLevelName={reachedLevelName}
            saveError={saveError}
            onRetrySave={() => void completeLesson(lesson.id)}
            nextLesson={nextLesson}
            trackName={trackName}
            trackPath={trackPath}
            youPath={learnTabPath(YOU_TAB)}
            onResultsVisibleChange={setResultsShowing}
          />
        )}
      </div>

      <footer id="sources" className="scroll-mt-4 text-sm text-slate-600 dark:text-gray-400">
        <p className="font-medium">Sources</p>
        <ul>
          {lesson.sources.map((source) => (
            <li key={source.url}>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex min-h-11 items-center rounded-sm text-brand-700 underline dark:text-brand-300 ${FOCUS_RING}`}
              >
                {source.label}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </article>
  )
}
