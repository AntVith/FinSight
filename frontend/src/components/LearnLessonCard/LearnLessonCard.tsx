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
        className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:text-gray-400 dark:hover:bg-gray-800/60 focus-visible:outline-2 focus-visible:outline-emerald-500"
      >
        <span aria-hidden="true" className="text-emerald-600 dark:text-emerald-400">
          &#10003;
        </span>
        <span className="flex-1">{lesson.title}</span>
        <span className="shrink-0 text-xs">
          <span className="sr-only">Completed, </span>
          {lesson.xp} XP earned
        </span>
        {recommended && <span className="sr-only">Related to your answer</span>}
      </Link>
    )
  }
  return (
    <Link
      to={`/dashboard/learn/${lesson.id}`}
      className={`flex items-center justify-between gap-3 rounded-lg border bg-white p-4 hover:border-emerald-400 dark:bg-gray-900 dark:hover:border-emerald-500 focus-visible:outline-2 focus-visible:outline-emerald-500 ${
        upNext ? 'border-emerald-500 dark:border-emerald-400' : 'border-slate-200 dark:border-white/10'
      }`}
    >
      <div>
        <p className="font-medium text-slate-900 dark:text-white">{lesson.title}</p>
        <p className="text-sm text-slate-600 dark:text-gray-400">
          {lesson.xp} XP, {lesson.quiz.length} quiz questions
        </p>
        {recommended && <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">Related to your answer</p>}
      </div>
      {upNext && (
        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200">
          Up next
        </span>
      )}
    </Link>
  )
}
