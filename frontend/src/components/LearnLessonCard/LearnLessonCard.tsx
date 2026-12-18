import { Link } from 'react-router-dom'

import type { Lesson } from '../../types'

interface Props {
  lesson: Lesson
  completed: boolean
  recommended?: boolean
}

/** LearnLessonCard links to one lesson and shows whether it is done. */
export const LearnLessonCard = ({ lesson, completed, recommended = false }: Props) => (
  <Link
    to={`/dashboard/learn/${lesson.id}`}
    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-gray-900 p-4 hover:border-emerald-400 dark:hover:border-emerald-500"
  >
    <div>
      <p className="font-medium text-slate-900 dark:text-white">{lesson.title}</p>
      <p className="text-sm text-slate-600 dark:text-gray-400">
        {lesson.xp} XP, {lesson.quiz.length} quiz questions
      </p>
      {recommended && <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">Related to your answer</p>}
    </div>
    <span
      className={`shrink-0 rounded-full px-2 py-1 text-xs ${
        completed ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200' : 'bg-slate-100 text-slate-600 dark:bg-gray-800 dark:text-gray-400'
      }`}
    >
      {completed ? 'Completed' : 'Not started'}
    </span>
  </Link>
)
