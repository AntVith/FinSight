import type { RefObject } from 'react'
import { Link } from 'react-router-dom'

import { LEARN_DISCLAIMER, tracks } from '../../content'
import type { Lesson } from '../../types'
import { FOCUS_RING } from '../../utils/focusRing'
import { learnTabPath, trackSlug } from '../../utils/learnTabs'
import { LessonProgressSteps } from '../LessonProgressSteps/LessonProgressSteps'

interface Props {
  lesson: Lesson
  completed: boolean
  /** The lesson view owns this ref so it can move focus to the title after navigation. */
  headingRef: RefObject<HTMLHeadingElement | null>
}

const reviewedFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

// ISO dates parse as UTC midnight, so formatting in UTC avoids a day-early date in western time zones.
const formatReviewed = (isoDate: string): string => reviewedFormatter.format(new Date(isoDate))

const crumbLink =
  `inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-medium text-brand-800 hover:bg-slate-100 dark:text-brand-300 dark:hover:bg-gray-800 ${FOCUS_RING}`
const chip =
  'inline-flex items-center rounded-full border px-3 py-1 text-[13px] font-medium'
const chipNeutral = `${chip} border-slate-500 bg-slate-100 text-slate-900 dark:border-gray-500 dark:bg-gray-800 dark:text-gray-100`
const chipAccent = `${chip} border-transparent bg-brand-50 text-brand-900 dark:bg-brand-400/10 dark:text-brand-200`

/** LessonHeader renders the breadcrumb, the page's only h1, chips, meta line, note and progress steps. */
export const LessonHeader = ({ lesson, completed, headingRef }: Props) => {
  const trackName = tracks.find((track) => track.id === lesson.track)?.title ?? ''
  const trackPath = learnTabPath(trackSlug(lesson.track))
  const questionCount = lesson.quiz.length

  return (
    <header className="space-y-3">
      <nav aria-label="Breadcrumb">
        <ol className="flex list-none flex-wrap items-center gap-1.5 p-0 text-sm">
          <li className="hidden sm:block">
            <Link to="/dashboard/learn" className={crumbLink}>
              Learn
            </Link>
          </li>
          <li aria-hidden="true" className="hidden text-slate-600 sm:block dark:text-gray-400">
            /
          </li>
          <li>
            <Link to={trackPath} className={crumbLink}>
              <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" className="sm:hidden">
                <path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {trackName}
            </Link>
          </li>
          <li aria-hidden="true" className="hidden text-slate-600 sm:block dark:text-gray-400">
            /
          </li>
          <li aria-current="page" className="hidden text-slate-600 sm:block dark:text-gray-400">
            {lesson.title}
          </li>
        </ol>
      </nav>

      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-[26px] leading-tight font-semibold tracking-tight text-slate-900 focus:outline-none sm:text-[34px] dark:text-white"
      >
        {lesson.title}
      </h1>

      <div className="flex flex-wrap gap-2">
        <span className={chipAccent}>{trackName}</span>
        <span className={completed ? chipAccent : chipNeutral}>
          {completed ? `Completed, ${lesson.xp} XP earned` : `${lesson.xp} XP`}
        </span>
        <span className={chipNeutral}>
          {questionCount} quiz {questionCount === 1 ? 'question' : 'questions'}
        </span>
      </div>

      <p className="text-[13px] text-slate-600 dark:text-gray-400">
        Tax year {lesson.taxYear} · Last reviewed {formatReviewed(lesson.lastReviewed)} ·{' '}
        <a href="#sources" className={`rounded-sm text-brand-800 underline dark:text-brand-300 ${FOCUS_RING}`}>
          Sources ({lesson.sources.length})
        </a>
      </p>
      <p className="rounded-lg border border-slate-500 bg-slate-100 px-3 py-2 text-[13px] text-slate-600 dark:border-gray-500 dark:bg-gray-800 dark:text-gray-400">
        {LEARN_DISCLAIMER}
      </p>

      <LessonProgressSteps completed={completed} />
    </header>
  )
}
