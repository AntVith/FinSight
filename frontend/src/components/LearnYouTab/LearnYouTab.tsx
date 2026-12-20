import { LEARN_DISCLAIMER } from '../../content'
import { useLearn } from '../../context/LearnContext'
import { deriveBadges } from '../../utils/learnLevels'
import { nextIncompleteLesson, pickedForYou } from '../../utils/learnTabs'
import { AboutYouCtas } from '../AboutYouCtas/AboutYouCtas'
import { LearnContinueButton } from '../LearnContinueButton/LearnContinueButton'
import { LearnLessonCard } from '../LearnLessonCard/LearnLessonCard'
import { LevelIcon } from '../LevelIcon/LevelIcon'
import { LevelJourneyBar } from '../LevelJourneyBar/LevelJourneyBar'
import { YourNumbersPanel } from '../YourNumbersPanel/YourNumbersPanel'

const CARD = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-900'

// Resume or finished panel; a plain block inside the hero, never its own region.
const ResumePanel = () => {
  const { completedLessonIds } = useLearn()
  const next = nextIncompleteLesson(completedLessonIds)
  if (!next) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-gray-900">
        <h3 className="font-semibold text-slate-900 dark:text-white">You finished every lesson</h3>
        <p className="text-sm text-slate-600 dark:text-gray-400">
          Every lesson stays open whenever you want to revisit one.
        </p>
      </div>
    )
  }
  const buttonLabel = completedLessonIds.length === 0 ? 'Start first lesson' : 'Continue'
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-brand-200 bg-white p-4 dark:border-brand-400/30 dark:bg-gray-900">
      <div className="min-w-0 flex-1">
        <h3 className="text-sm text-slate-600 dark:text-gray-400">Pick up where you left off</h3>
        <p className="font-medium text-slate-900 [overflow-wrap:anywhere] dark:text-white">{next.title}</p>
        <p className="text-sm text-slate-600 dark:text-gray-400">
          {next.xp} XP, {next.quiz.length} quiz questions
        </p>
      </div>
      <LearnContinueButton to={`/dashboard/learn/${next.id}`} label={buttonLabel} />
    </div>
  )
}

const BadgesSection = () => {
  const { completedLessonIds } = useLearn()
  const earned = new Set(deriveBadges(completedLessonIds).map((badge) => badge.id))
  const all = [
    { id: 'first_lesson', name: 'First lesson' },
    { id: 'track_finished', name: 'Track finished' },
  ] as const
  return (
    <section aria-label="Badges" className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-600 dark:text-gray-400">Badges</h3>
      <ul className="flex flex-wrap gap-2">
        {all.map((badge) => (
          <li
            key={badge.id}
            className={`rounded-full border px-3 py-1 text-sm ${
              earned.has(badge.id)
                ? 'border-brand-300 bg-brand-50 text-brand-900 dark:border-brand-400/40 dark:bg-brand-400/10 dark:text-brand-200'
                : 'border-slate-200 text-slate-500 dark:border-white/10 dark:text-gray-400'
            }`}
          >
            {badge.name}
            <span className="sr-only">{earned.has(badge.id) ? ', earned' : ', not yet earned'}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const HERO =
  'grid gap-x-7 gap-y-5 rounded-xl border border-slate-200 bg-gradient-to-br from-brand-50 to-white/70 p-[18px] shadow-sm min-[40.01rem]:p-6 dark:border-white/10 dark:from-brand-950 dark:to-gray-900 grid-cols-[auto_minmax(0,1fr)] min-[64rem]:grid-cols-[auto_minmax(0,1fr)_minmax(0,19rem)] min-[64rem]:items-center'
const DISC =
  'flex size-[88px] items-center justify-center rounded-full border border-brand-200 bg-white min-[40.01rem]:size-32 dark:border-brand-400/30 dark:bg-gray-900'

// Level hero: disc, level text and resume panel on one row (wide), journey bar on its own full-width row.
const LevelCard = () => {
  const { levelProgress } = useLearn()
  const { level, next, xp } = levelProgress
  return (
    <section aria-label="Your level" className={HERO}>
      <div className={DISC}>
        <LevelIcon levelId={level.id} size={128} className="size-[64px] min-[40.01rem]:size-[96px]" />
      </div>
      <div className="min-w-0 space-y-3 self-center">
        <h2 className="text-[26px] font-bold text-slate-900 [overflow-wrap:anywhere] min-[40.01rem]:text-[32px] dark:text-white">
          {level.name}
        </h2>
        <p className="text-slate-700 [overflow-wrap:anywhere] dark:text-gray-300">
          {xp.toLocaleString()} XP{next ? `. ${(next.minXp - xp).toLocaleString()} XP to ${next.name}.` : '. Top level reached.'}
        </p>
        <BadgesSection />
      </div>
      <div className="col-span-full min-w-0 space-y-3 min-[64rem]:row-start-2">
        <LevelJourneyBar xp={xp} />
        <p className="text-sm text-slate-600 dark:text-gray-400">
          XP comes only from finishing lessons and quizzes, never from spending or linking accounts.
        </p>
      </div>
      <div className="col-span-full min-w-0 min-[64rem]:col-span-1 min-[64rem]:col-start-3 min-[64rem]:row-start-1">
        <ResumePanel />
      </div>
    </section>
  )
}

const PickedForYou = () => {
  const { profile, completedLessonIds } = useLearn()
  const picked = pickedForYou(profile, completedLessonIds)
  if (picked.length === 0) return null
  return (
    <section aria-label="Picked for you" className={`${CARD} space-y-3`}>
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Picked for you</h2>
      <ul className="space-y-2">
        {picked.map((lesson) => (
          <li key={lesson.id}>
            <LearnLessonCard lesson={lesson} completed={false} recommended />
          </li>
        ))}
      </ul>
    </section>
  )
}

const WARNING_ICON = (
  <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-5 w-5 shrink-0">
    <path
      fillRule="evenodd"
      d="M8.5 3.4a1.7 1.7 0 0 1 3 0l6 10.6A1.7 1.7 0 0 1 16 16.5H4A1.7 1.7 0 0 1 2.5 14L8.5 3.4ZM10 7a.8.8 0 0 0-.8.8v3a.8.8 0 0 0 1.6 0v-3A.8.8 0 0 0 10 7Zm0 6.4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
      clipRule="evenodd"
    />
  </svg>
)

const ALERT = 'flex gap-2 rounded-md bg-amber-50 p-3 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200'

const PULSE = 'bg-slate-200 motion-safe:animate-pulse dark:bg-gray-800'

// Mirrors the hero structure (disc, title, badges, bar row, resume panel) so loading causes little layout shift.
const LoadingSkeleton = () => (
  <div role="status" className="space-y-5">
    <div aria-hidden="true" className={HERO}>
      <div className={`${DISC} border-transparent ${PULSE}`} />
      <div className="min-w-0 space-y-3 self-center">
        <div className={`h-[34px] w-40 max-w-full rounded min-[40.01rem]:h-[42px] ${PULSE}`} />
        <div className={`h-6 w-48 max-w-full rounded ${PULSE}`} />
        <div className="flex gap-2">
          <div className={`h-8 w-24 rounded-full ${PULSE}`} />
          <div className={`h-8 w-28 rounded-full ${PULSE}`} />
        </div>
      </div>
      <div className="col-span-full min-w-0 space-y-3 min-[64rem]:row-start-2">
        <div className={`mx-4 h-[30px] rounded-full ${PULSE}`} />
        <div className={`h-5 w-3/4 rounded ${PULSE}`} />
      </div>
      <div className="col-span-full min-w-0 min-[64rem]:col-span-1 min-[64rem]:col-start-3 min-[64rem]:row-start-1">
        <div className={`h-[104px] rounded-xl ${PULSE}`} />
      </div>
    </div>
    <p className="text-sm text-slate-600 dark:text-gray-400">Loading your progress…</p>
  </div>
)

/** LearnYouTab holds the personal side of Learn: one level hero, then answers, picks and numbers. */
export const LearnYouTab = () => {
  const { status, reload, saveError } = useLearn()

  if (status === 'loading') {
    return <LoadingSkeleton />
  }

  return (
    <div className="space-y-5">
      {status === 'error' && (
        <div role="alert" className={ALERT}>
          {WARNING_ICON}
          <p>
            We could not load your saved progress. You can still read every lesson.{' '}
            <button type="button" onClick={reload} className="min-h-[44px] underline">
              Try again
            </button>
          </p>
        </div>
      )}
      {saveError && (
        <div role="alert" className={ALERT}>
          {WARNING_ICON}
          <p>{saveError}</p>
        </div>
      )}
      <LevelCard />
      {/* DOM order is the phone order; two columns from 50rem. */}
      <div className="grid items-start gap-5 min-[50rem]:grid-cols-2">
        <div className="space-y-5">
          <AboutYouCtas />
          <PickedForYou />
        </div>
        <YourNumbersPanel />
      </div>
      <p className="text-sm text-slate-600 dark:text-gray-400">{LEARN_DISCLAIMER}</p>
    </div>
  )
}
