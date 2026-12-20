import { Link } from 'react-router-dom'

import { tracks } from '../../content'
import { FOCUS_RING } from '../../utils/focusRing'
import { learnTabPath, stageProgress, trackSlug } from '../../utils/learnTabs'
import type { StageState } from '../../utils/learnTabs'
import type { TrackId } from '../../types'

interface Props {
  completedLessonIds: readonly string[]
  /**
   * Stage ids to tag "Suggested for you". Empty by default; the caller decides, so this component
   * reads no profile data and never reorders, locks or hides a stage.
   */
  suggestedTrackIds?: readonly TrackId[]
}

const STATE_LABEL: Record<StageState, string> = {
  completed: 'Completed',
  'in-progress': 'In progress',
  'not-started': 'Not started',
}

const STATE_PILL: Record<StageState, string> = {
  completed: 'bg-brand-50 text-brand-900 dark:bg-brand-400/10 dark:text-brand-200',
  'in-progress': 'bg-amber-50 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200',
  'not-started': 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-gray-400',
}

const NODE: Record<StageState, string> = {
  completed: 'bg-brand-600 text-white dark:bg-brand-400 dark:text-brand-950',
  'in-progress': 'bg-slate-100 text-slate-800 outline outline-2 outline-brand-500 dark:bg-white/10 dark:text-white',
  'not-started': 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-gray-300',
}

/** LearnJourney lists every stage in fixed order with derived progress; each row opens its stage tab. */
export const LearnJourney = ({ completedLessonIds, suggestedTrackIds = [] }: Props) => (
  <section
    aria-labelledby="learn-journey-heading"
    className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-900"
  >
    <div>
      <h2 id="learn-journey-heading" className="text-lg font-semibold text-slate-900 dark:text-white">
        Your journey
      </h2>
      <p className="text-sm text-slate-600 dark:text-gray-400">
        {tracks.length} stages, in order. Open any stage whenever you like; nothing is locked.
      </p>
    </div>
    <ol className="space-y-2">
      {tracks.map((track, index) => {
        const progress = stageProgress(track.id, completedLessonIds)
        const suggested = suggestedTrackIds.includes(track.id)
        return (
          <li key={track.id}>
            <Link
              to={learnTabPath(trackSlug(track.id))}
              className={`flex min-h-14 flex-wrap items-center gap-x-3.5 gap-y-1 rounded-xl border border-slate-200 px-4 py-3 hover:border-brand-500 dark:border-white/10 ${FOCUS_RING}`}
            >
              <span
                aria-hidden="true"
                className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${NODE[progress.state]}`}
              >
                {progress.state === 'completed' ? '\u2713' : index + 1}
              </span>
              <span className="min-w-0 flex-1 basis-40">
                <span className="block font-semibold text-slate-900 [overflow-wrap:anywhere] dark:text-white">
                  Stage {index + 1}: {track.title}
                </span>
                <span className="block text-sm text-slate-600 dark:text-gray-400">
                  {progress.done} of {progress.total} completed, {progress.xp} XP
                </span>
              </span>
              {suggested && (
                <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs text-violet-900 dark:bg-violet-400/15 dark:text-violet-200">
                  Suggested for you
                </span>
              )}
              <span className={`rounded-full px-2.5 py-0.5 text-xs whitespace-nowrap ${STATE_PILL[progress.state]}`}>
                {STATE_LABEL[progress.state]}
              </span>
            </Link>
          </li>
        )
      })}
    </ol>
  </section>
)
