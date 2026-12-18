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
    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 hover:border-emerald-400"
  >
    <div>
      <p className="font-medium text-slate-900">{lesson.title}</p>
      <p className="text-sm text-slate-600">
        {lesson.xp} XP, {lesson.quiz.length} quiz questions
      </p>
      {recommended && <p className="mt-1 text-xs text-emerald-700">Related to your answer</p>}
    </div>
    <span
      className={`shrink-0 rounded-full px-2 py-1 text-xs ${
        completed ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
      }`}
    >
      {completed ? 'Completed' : 'Not started'}
    </span>
  </Link>
)
