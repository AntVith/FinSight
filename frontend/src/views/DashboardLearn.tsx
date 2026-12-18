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

interface CatalogGroup {
  id: string
  title: string
  summary: string | null
  lessons: Lesson[]
  recommended: boolean
}

/** Builds the catalog; with children, a leading group holds the recommended lessons and tracks omit them. */
const buildCatalog = (hasChildren: boolean | null): CatalogGroup[] => {
  const related = hasChildren === true ? lessons.filter(isTrumpLesson) : []
  const relatedIds = new Set(related.map((lesson) => lesson.id))
  const trackGroups = tracks.map((track) => ({
    id: track.id,
    title: track.title,
    summary: track.summary,
    lessons: lessons.filter((lesson) => lesson.track === track.id && !relatedIds.has(lesson.id)),
    recommended: false,
  }))
  const groups =
    related.length > 0
      ? [{ id: 'related', title: 'Related to your answer', summary: null, lessons: related, recommended: true }, ...trackGroups]
      : trackGroups
  return groups.filter((group) => group.lessons.length > 0)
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
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">Your level</h2>
          <p className="text-slate-700 dark:text-gray-300">
            {level.name}, {xp} XP
            {next ? `. ${next.minXp - xp} XP to ${next.name}.` : '. Top level reached.'}
          </p>
          <div
            role="progressbar"
            aria-label="Progress to next level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(fractionToNext * 100)}
            className="mt-2 h-2 w-full rounded-full bg-slate-200 dark:bg-gray-800"
          >
            <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${Math.round(fractionToNext * 100)}%` }} />
          </div>
        </div>
      </header>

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

      <AboutYouCtas />

      <YourNumbersPanel />

      {buildCatalog(profile.has_children).map((group) => {
        const doneCount = group.lessons.filter((lesson) => completedLessonIds.includes(lesson.id)).length
        return (
          <section key={group.id} aria-label={group.title} className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{group.title}</h2>
              {group.summary && <p className="text-sm text-slate-600 dark:text-gray-400">{group.summary}</p>}
              <p className="text-sm text-slate-600 dark:text-gray-400">
                {doneCount} of {group.lessons.length} completed
              </p>
            </div>
            <ul className="space-y-2">
              {group.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <LearnLessonCard
                    lesson={lesson}
                    completed={completedLessonIds.includes(lesson.id)}
                    recommended={group.recommended}
                  />
                </li>
              ))}
            </ul>
          </section>
        )
      })}

      <p className="text-sm text-slate-600 dark:text-gray-400">{LEARN_DISCLAIMER}</p>
    </div>
  )
}
