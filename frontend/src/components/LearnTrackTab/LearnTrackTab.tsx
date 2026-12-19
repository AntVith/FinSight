import { LEARN_DISCLAIMER, lessons } from '../../content'
import { useLearn } from '../../context/LearnContext'
import type { Track } from '../../types'
import { nextIncompleteLesson, relatedLessonIds } from '../../utils/learnTabs'
import { LearnContinueButton } from '../LearnContinueButton/LearnContinueButton'
import { LearnLessonCard } from '../LearnLessonCard/LearnLessonCard'

interface Props {
  track: Track
}

/** LearnTrackTab shows one track: progress header, a small Continue button and its lesson rows. */
export const LearnTrackTab = ({ track }: Props) => {
  const { status, completedLessonIds, profile } = useLearn()
  const trackLessons = lessons.filter((lesson) => lesson.track === track.id)
  const doneCount = trackLessons.filter((lesson) => completedLessonIds.includes(lesson.id)).length
  const totalXp = trackLessons.reduce((sum, lesson) => sum + lesson.xp, 0)
  const earnedXp = trackLessons
    .filter((lesson) => completedLessonIds.includes(lesson.id))
    .reduce((sum, lesson) => sum + lesson.xp, 0)
  const next = nextIncompleteLesson(completedLessonIds, trackLessons)
  const related = new Set(relatedLessonIds(profile))
  const percent = trackLessons.length > 0 ? Math.round((doneCount / trackLessons.length) * 100) : 0
  const loading = status === 'loading'

  return (
    <div className="space-y-5">
      <header className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-gray-900">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{track.title}</h2>
          <p className="text-sm text-slate-600 dark:text-gray-400">{track.summary}</p>
        </div>
        {loading ? (
          <p role="status" className="text-sm text-slate-600 dark:text-gray-400">
            Loading your progress…
          </p>
        ) : (
          <>
            <p className="text-sm text-slate-700 dark:text-gray-300">
              {doneCount} of {trackLessons.length} lessons completed, {earnedXp} of {totalXp} XP earned
            </p>
            <div
              role="progressbar"
              aria-label={`${track.title} progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="h-2 w-full rounded-full bg-slate-200 dark:bg-gray-800"
            >
              <div
                className="h-2 rounded-full bg-emerald-500 motion-safe:transition-[width] motion-safe:duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
            {next ? (
              <div className="flex flex-wrap items-center gap-3">
                <LearnContinueButton
                  to={`/dashboard/learn/${next.id}`}
                  label={doneCount === 0 ? 'Start' : 'Continue'}
                />
                <span className="text-sm text-slate-700 dark:text-gray-300">{next.title}</span>
              </div>
            ) : (
              <p className="text-sm text-emerald-800 dark:text-emerald-300">
                Track finished. Every lesson stays open if you want to revisit it.
              </p>
            )}
          </>
        )}
      </header>

      <ul className="space-y-2">
        {trackLessons.map((lesson) => (
          <li key={lesson.id}>
            <LearnLessonCard
              lesson={lesson}
              completed={completedLessonIds.includes(lesson.id)}
              upNext={!loading && next?.id === lesson.id}
              recommended={related.has(lesson.id)}
            />
          </li>
        ))}
      </ul>
      <p className="text-sm text-slate-600 dark:text-gray-400">{LEARN_DISCLAIMER}</p>
    </div>
  )
}
