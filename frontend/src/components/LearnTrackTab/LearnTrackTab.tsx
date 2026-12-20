import { disclaimerFor, lessons, stageLabel } from '../../content'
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
      {/* While loading, the whole header frame is the status region so its height equals the loaded header. */}
      <div role={loading ? 'status' : undefined}>
      <header className="space-y-3 rounded-xl border border-slate-200 bg-gradient-to-br from-brand-50 to-white p-4 dark:border-white/10 dark:from-brand-950 dark:to-gray-900">
        <div>
          <p className="text-sm font-medium text-brand-800 dark:text-brand-300">{stageLabel(track.id)}</p>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{track.title}</h2>
          <p className="text-sm text-slate-600 dark:text-gray-400">{track.summary}</p>
          <p className="mt-1 text-sm text-slate-700 dark:text-gray-300">
            <span className="font-medium">What you will learn:</span> {track.learnLine}
          </p>
        </div>
        {loading ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-600 dark:text-gray-400">Loading your progress…</p>
            <div aria-hidden="true" className="h-2 w-full rounded-full bg-slate-200 motion-safe:animate-pulse dark:bg-gray-800" />
            <div aria-hidden="true" className="h-11 w-32 rounded-md bg-slate-200 motion-safe:animate-pulse dark:bg-gray-800" />
          </div>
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
                className="h-2 rounded-full bg-brand-500 motion-safe:transition-[width] motion-safe:duration-500"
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
              <p className="text-sm text-brand-800 dark:text-brand-300">
                Stage finished. Every lesson stays open if you want to revisit it.
              </p>
            )}
          </>
        )}
      </header>
      </div>

      <ol aria-label="Lessons">
        {trackLessons.map((lesson, index) => {
          const completed = completedLessonIds.includes(lesson.id)
          const upNext = !loading && next?.id === lesson.id
          const nodeStyle = completed
            ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-400 dark:bg-brand-400 dark:text-brand-950'
            : upNext
              ? 'border-brand-500 bg-white text-brand-700 dark:border-brand-400 dark:bg-gray-900 dark:text-brand-300'
              : 'border-slate-300 bg-white text-slate-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400'
          return (
            <li key={lesson.id} className="relative py-1 pl-11">
              <span
                aria-hidden="true"
                className={`absolute left-[13px] w-0.5 bg-slate-200 dark:bg-gray-700 ${index === 0 ? 'top-1/2' : 'top-0'} ${
                  index === trackLessons.length - 1 ? 'bottom-1/2' : 'bottom-0'
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute left-0 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-semibold ${nodeStyle}`}
              >
                {completed ? '\u2713' : index + 1}
              </span>
              <LearnLessonCard
                lesson={lesson}
                completed={completed}
                upNext={upNext}
                recommended={related.has(lesson.id)}
              />
            </li>
          )
        })}
      </ol>
      <p className="text-sm text-slate-600 dark:text-gray-400">{trackLessons.length > 0 ? disclaimerFor(trackLessons[0]) : null}</p>
    </div>
  )
}
