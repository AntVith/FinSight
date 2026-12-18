import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

import { AboutYouCtas } from '../components/AboutYouCtas/AboutYouCtas'
import { LearnLessonCard } from '../components/LearnLessonCard/LearnLessonCard'
import { LevelIcon } from '../components/LevelIcon/LevelIcon'
import { YourNumbersPanel } from '../components/YourNumbersPanel/YourNumbersPanel'
import { LEARN_DISCLAIMER, lessons, tracks } from '../content'
import { useLearn } from '../context/LearnContext'
import type { Lesson } from '../types'

const isTrumpLesson = (lesson: Lesson): boolean => lesson.id.startsWith('trump-account')

/** Orders lessons for display; Trump account lessons go first when the learner has children. */
const sortLessonsForProfile = (trackLessons: Lesson[], hasChildren: boolean | null): Lesson[] => {
  if (hasChildren !== true) return trackLessons
  return [...trackLessons].sort((left, right) => Number(isTrumpLesson(right)) - Number(isTrumpLesson(left)))
}

export const DashboardLearn = () => {
  const { status, completedLessonIds, profile, levelProgress, saveError, reload } = useLearn()
  const { level, next, xp, fractionToNext } = levelProgress
  const { hash } = useLocation()

  // The anchor target only exists once progress has loaded, so scroll after that.
  useEffect(() => {
    if (status === 'loading' || !hash) return
    document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [status, hash])

  if (status === 'loading') {
    return <p role="status">Loading your progress…</p>
  }

  return (
    <div className="space-y-8">
      <header className="flex items-center gap-4">
        <LevelIcon levelId={level.id} size={64} />
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-slate-900">Learn</h1>
          <p className="text-slate-700">
            {level.name}, {xp} XP
            {next ? `. ${next.minXp - xp} XP to ${next.name}.` : '. Top level reached.'}
          </p>
          <div
            role="progressbar"
            aria-label="Progress to next level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(fractionToNext * 100)}
            className="mt-2 h-2 w-full rounded-full bg-slate-200"
          >
            <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${Math.round(fractionToNext * 100)}%` }} />
          </div>
        </div>
      </header>

      {status === 'error' && (
        <div role="alert" className="rounded-md bg-amber-50 p-3 text-amber-900">
          We could not load your saved progress. You can still read every lesson.{' '}
          <button type="button" onClick={reload} className="underline">
            Try again
          </button>
        </div>
      )}
      {saveError && (
        <p role="alert" className="rounded-md bg-amber-50 p-3 text-amber-900">
          {saveError}
        </p>
      )}

      <AboutYouCtas />

      <YourNumbersPanel />

      {tracks.map((track) => {
        const trackLessons = sortLessonsForProfile(
          lessons.filter((lesson) => lesson.track === track.id),
          profile.has_children,
        )
        const doneCount = trackLessons.filter((lesson) => completedLessonIds.includes(lesson.id)).length
        return (
          <section key={track.id} aria-label={track.title} className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{track.title}</h2>
              <p className="text-sm text-slate-600">{track.summary}</p>
              <p className="text-sm text-slate-600">
                {doneCount} of {trackLessons.length} completed
              </p>
            </div>
            <ul className="space-y-2">
              {trackLessons.map((lesson) => (
                <li key={lesson.id}>
                  <LearnLessonCard
                    lesson={lesson}
                    completed={completedLessonIds.includes(lesson.id)}
                    recommended={profile.has_children === true && isTrumpLesson(lesson)}
                  />
                </li>
              ))}
            </ul>
          </section>
        )
      })}

      <p className="text-sm text-slate-600">{LEARN_DISCLAIMER}</p>
    </div>
  )
}
