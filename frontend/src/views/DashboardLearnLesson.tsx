import { Link, useParams } from 'react-router-dom'

import { CalculatorPanel } from '../components/CalculatorPanel/CalculatorPanel'
import { LessonQuiz } from '../components/LessonQuiz/LessonQuiz'
import { LEARN_DISCLAIMER, lessonStamp, lessons, renderLessonBody } from '../content'
import { useLearn } from '../context/LearnContext'

const CALCULATOR_BY_LESSON: Record<string, 'budget' | 'growth'> = {
  'budget-50-30-20': 'budget',
  'compound-interest': 'growth',
}

export const DashboardLearnLesson = () => {
  const { lessonId } = useParams<{ lessonId: string }>()
  const { status, completedLessonIds, profile, saveError, completeLesson, reload } = useLearn()
  const lesson = lessons.find((candidate) => candidate.id === lessonId)

  if (!lesson) {
    return (
      <div className="space-y-3">
        <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">We could not find that lesson</h2>
        <Link to="/dashboard/learn" className="text-emerald-700 dark:text-emerald-400 underline">
          Back to Learn
        </Link>
      </div>
    )
  }

  const completed = completedLessonIds.includes(lesson.id)
  const calculator = CALCULATOR_BY_LESSON[lesson.id]

  return (
    <article className="space-y-6">
      <Link to="/dashboard/learn" className="text-sm text-emerald-700 dark:text-emerald-400 underline">
        Back to Learn
      </Link>
      <header>
        <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">{lesson.title}</h2>
        <p className="text-sm text-slate-600 dark:text-gray-400">{lessonStamp(lesson)}</p>
        <p className="text-sm text-slate-600 dark:text-gray-400">{LEARN_DISCLAIMER}</p>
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

      <div className="space-y-3 text-slate-800 dark:text-gray-200">
        {renderLessonBody(lesson).map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      {calculator && <CalculatorPanel kind={calculator} incomeBand={profile.monthly_income_band} />}

      {completed ? (
        <p role="status" className="text-emerald-800 dark:text-emerald-300">
          Lesson completed. You earned {lesson.xp} XP.
        </p>
      ) : (
        <LessonQuiz questions={lesson.quiz} onPassed={() => void completeLesson(lesson.id)} />
      )}

      <footer className="text-sm text-slate-600 dark:text-gray-400">
        <p>Sources</p>
        <ul>
          {lesson.sources.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-emerald-700 dark:text-emerald-400 underline">
                {source.label}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </article>
  )
}
