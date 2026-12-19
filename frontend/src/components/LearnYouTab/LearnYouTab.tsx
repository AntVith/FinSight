import { LEARN_DISCLAIMER } from '../../content'
import { useLearn } from '../../context/LearnContext'
import { LEVELS, deriveBadges } from '../../utils/learnLevels'
import { nextIncompleteLesson, pickedForYou } from '../../utils/learnTabs'
import { AboutYouCtas } from '../AboutYouCtas/AboutYouCtas'
import { LearnContinueButton } from '../LearnContinueButton/LearnContinueButton'
import { LearnLessonCard } from '../LearnLessonCard/LearnLessonCard'
import { LevelIcon } from '../LevelIcon/LevelIcon'
import { YourNumbersPanel } from '../YourNumbersPanel/YourNumbersPanel'

const CARD = 'rounded-lg border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-gray-900'

const ResumeCard = () => {
  const { completedLessonIds } = useLearn()
  const next = nextIncompleteLesson(completedLessonIds)
  if (!next) {
    return (
      <section aria-label="Learning complete" className={CARD}>
        <h2 className="font-semibold text-slate-900 dark:text-white">You finished every lesson</h2>
        <p className="text-sm text-slate-600 dark:text-gray-400">
          Every lesson stays open whenever you want to revisit one.
        </p>
      </section>
    )
  }
  const buttonLabel = completedLessonIds.length === 0 ? 'Start first lesson' : 'Continue'
  return (
    <section
      aria-label="Pick up where you left off"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-400/30 dark:bg-emerald-400/10"
    >
      <div className="min-w-0 flex-1">
        <h2 className="text-sm text-slate-600 dark:text-gray-400">Pick up where you left off</h2>
        <p className="font-medium text-slate-900 dark:text-white">{next.title}</p>
        <p className="text-sm text-slate-600 dark:text-gray-400">
          {next.xp} XP, {next.quiz.length} quiz questions
        </p>
      </div>
      <LearnContinueButton to={`/dashboard/learn/${next.id}`} label={buttonLabel} />
    </section>
  )
}

const LevelCard = () => {
  const { levelProgress } = useLearn()
  const { level, next, xp, fractionToNext } = levelProgress
  const percent = Math.round(fractionToNext * 100)
  return (
    <section aria-label="Your level" className={`${CARD} space-y-4`}>
      <div className="flex items-center gap-4">
        <LevelIcon levelId={level.id} size={96} />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">{level.name}</h2>
          <p className="text-slate-700 dark:text-gray-300">
            {xp} XP{next ? `. ${next.minXp - xp} XP to ${next.name}.` : '. Top level reached.'}
          </p>
          <div
            role="progressbar"
            aria-label="Progress to next level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="mt-2 h-2.5 w-full rounded-full bg-slate-200 dark:bg-gray-800"
          >
            <div
              className="h-2.5 rounded-full bg-emerald-500 motion-safe:transition-[width] motion-safe:duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>
      <ol aria-label="Level ladder" className="flex justify-between gap-1">
        {LEVELS.map((step) => {
          const reached = xp >= step.minXp
          const current = step.id === level.id
          return (
            <li
              key={step.id}
              aria-current={current ? 'step' : undefined}
              className={`flex-1 text-center text-xs ${current ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-gray-400'}`}
            >
              <span aria-hidden="true" className={`mx-auto mb-1 grid h-10 w-10 place-items-center rounded-full ${reached ? 'bg-emerald-50 dark:bg-emerald-400/10' : 'opacity-50'} ${current ? 'ring-2 ring-emerald-500' : ''}`}>
                <LevelIcon levelId={step.id} size={28} />
              </span>
              <span className="block">{step.name}</span>
              <span className="block">{step.minXp} XP</span>
            </li>
          )
        })}
      </ol>
      <p className="text-sm text-slate-600 dark:text-gray-400">
        XP comes only from finishing lessons and quizzes, never from spending or linking accounts.
      </p>
    </section>
  )
}

const BadgesCard = () => {
  const { completedLessonIds } = useLearn()
  const earned = new Set(deriveBadges(completedLessonIds).map((badge) => badge.id))
  const all = [
    { id: 'first_lesson', name: 'First lesson' },
    { id: 'track_finished', name: 'Track finished' },
  ] as const
  return (
    <section aria-label="Badges" className={`${CARD} space-y-3`}>
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Badges</h2>
      <ul className="flex flex-wrap gap-3">
        {all.map((badge) => (
          <li
            key={badge.id}
            className={`rounded-full border px-3 py-1 text-sm ${
              earned.has(badge.id)
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-400/40 dark:bg-emerald-400/10 dark:text-emerald-200'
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

const PickedForYou = () => {
  const { profile, completedLessonIds } = useLearn()
  const picked = pickedForYou(profile, completedLessonIds)
  if (picked.length === 0) return null
  return (
    <section aria-label="Picked for you" className="space-y-3">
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

/** LearnYouTab holds the personal side of Learn: resume, level, badges, answers, picks and numbers. */
export const LearnYouTab = () => {
  const { status, reload, saveError } = useLearn()

  if (status === 'loading') {
    return <p role="status">Loading your progress…</p>
  }

  return (
    <div className="space-y-5">
      {status === 'error' && (
        <div role="alert" className="rounded-md bg-amber-50 p-3 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
          We could not load your saved progress. You can still read every lesson.{' '}
          <button type="button" onClick={reload} className="underline">
            Try again
          </button>
        </div>
      )}
      {saveError && (
        <p role="alert" className="rounded-md bg-amber-50 p-3 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
          {saveError}
        </p>
      )}
      <ResumeCard />
      {/* DOM order is the phone order; columns are placed explicitly from lg up. */}
      <div className="grid items-start gap-5 lg:grid-cols-2 lg:grid-rows-[auto_auto_1fr]">
        <div className="lg:col-start-1 lg:row-start-1">
          <LevelCard />
        </div>
        <div className="lg:col-start-1 lg:row-start-2">
          <BadgesCard />
        </div>
        <div className="lg:col-start-2 lg:row-span-3 lg:row-start-1 space-y-5">
          <AboutYouCtas />
          <PickedForYou />
        </div>
        <div className="lg:col-start-1 lg:row-start-3">
          <YourNumbersPanel />
        </div>
      </div>
      <p className="text-sm text-slate-600 dark:text-gray-400">{LEARN_DISCLAIMER}</p>
    </div>
  )
}
