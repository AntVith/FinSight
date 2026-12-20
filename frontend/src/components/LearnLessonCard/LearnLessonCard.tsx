import { Link } from 'react-router-dom'

import type { Lesson } from '../../types'

interface Props {
  lesson: Lesson
  completed: boolean
  recommended?: boolean
  upNext?: boolean
}

/** LearnLessonCard links to one lesson; completed rows stay compact so unfinished ones stand out. */
export const LearnLessonCard = ({ lesson, completed, recommended = false, upNext = false }: Props) => {
  if (completed) {
    return (
      <Link
        to={`/dashboard/learn/${lesson.id}`}
        className="flex min-h-[44px] items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:text-gray-400 dark:hover:bg-gray-800/60 focus-visible:outline-2 focus-visible:outline-brand-500"
      >
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{lesson.title}</span>
        <span className="shrink-0 text-xs [overflow-wrap:anywhere]">
          <span className="sr-only">Completed, </span>
          {lesson.xp} XP earned
        </span>
        <span aria-hidden="true" className="shrink-0 text-slate-400 dark:text-gray-500">
          &#8250;
        </span>
        {recommended && <span className="sr-only">Related to your answer</span>}
      </Link>
    )
  }
  return (
    <Link
      to={`/dashboard/learn/${lesson.id}`}
      className={`flex min-h-[44px] items-center justify-between gap-3 rounded-lg border bg-white p-4 hover:border-brand-400 dark:bg-gray-900 dark:hover:border-brand-500 focus-visible:outline-2 focus-visible:outline-brand-500 ${
        upNext ? 'border-brand-500 dark:border-brand-400' : 'border-slate-200 dark:border-white/10'
      }`}
    >
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <p className="font-medium text-slate-900 dark:text-white">{lesson.title}</p>
        <p className="text-sm text-slate-600 dark:text-gray-400">
          {lesson.xp} XP, {lesson.quiz.length} quiz questions
        </p>
        {recommended && <p className="mt-1 text-xs text-brand-700 dark:text-brand-300">Related to your answer</p>}
      </div>
      <span className="flex shrink-0 items-center gap-2">
        {upNext && (
          <span className="rounded-full bg-brand-100 px-2 py-1 text-xs text-brand-800 dark:bg-brand-400/15 dark:text-brand-200">
            Up next
          </span>
        )}
        <span aria-hidden="true" className="text-slate-400 dark:text-gray-500">
          &#8250;
        </span>
      </span>
    </Link>
  )
}
