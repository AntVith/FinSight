import { lessons, tracks } from '../content'
import type { Lesson, LearnProfile, TrackId } from '../types'

export const YOU_TAB = 'you'

/** URL slug for a track tab, for example `money-foundations`. */
export const trackSlug = (trackId: TrackId): string => trackId.replace(/_/g, '-')

/** Every valid `?tab=` value, You first and then one per track in content order. */
export const tabSlugs = (): string[] => [YOU_TAB, ...tracks.map((track) => trackSlug(track.id))]

/** Resolves a raw `?tab=` value; anything unknown or missing falls back to You. */
export const resolveTab = (raw: string | null): string => (raw !== null && tabSlugs().includes(raw) ? raw : YOU_TAB)

/** Path to a track tab, used by lesson back links and calls to action. */
export const learnTabPath = (slug: string): string => `/dashboard/learn?tab=${slug}`

/** First lesson in content order that is not completed, or null when all are done. */
export const nextIncompleteLesson = (
  completedLessonIds: readonly string[],
  pool: readonly Lesson[] = lessons,
): Lesson | null => pool.find((lesson) => !completedLessonIds.includes(lesson.id)) ?? null

/**
 * The lesson to suggest after finishing `current`: the next incomplete lesson in the same track in
 * content order, else the first incomplete lesson of the other track, else null. `current` is never returned.
 */
export const nextLessonAfter = (
  current: Lesson,
  completedLessonIds: readonly string[],
  pool: readonly Lesson[] = lessons,
): Lesson | null => {
  const open = pool.filter((lesson) => lesson.id !== current.id && !completedLessonIds.includes(lesson.id))
  return open.find((lesson) => lesson.track === current.track) ?? open[0] ?? null
}

const CHILDREN_LESSON_IDS = ['trump-account-basics', 'trump-account-children']
const STUDENT_LOAN_LESSON_IDS = ['deductions-vs-credits']

/** Ids of lessons related to the learner's profile answers; used for tags and Picked for you. */
export const relatedLessonIds = (profile: LearnProfile): string[] => [
  ...(profile.has_children === true ? CHILDREN_LESSON_IDS : []),
  ...(profile.has_student_loans === true ? STUDENT_LOAN_LESSON_IDS : []),
]

/**
 * At most two incomplete lessons picked from the profile. When both answers apply,
 * one lesson from each group comes first so neither topic crowds the other out.
 */
export const pickedForYou = (profile: LearnProfile, completedLessonIds: readonly string[]): Lesson[] => {
  const groups = [
    profile.has_children === true ? CHILDREN_LESSON_IDS : [],
    profile.has_student_loans === true ? STUDENT_LOAN_LESSON_IDS : [],
  ]
  const ordered: string[] = []
  const longest = Math.max(...groups.map((group) => group.length))
  for (let index = 0; index < longest; index += 1) {
    groups.forEach((group) => {
      if (group[index]) ordered.push(group[index])
    })
  }
  return ordered
    .map((id) => lessons.find((lesson) => lesson.id === id))
    .filter((lesson): lesson is Lesson => lesson !== undefined && !completedLessonIds.includes(lesson.id))
    .slice(0, 2)
}

/** DOM ids that tie each tab to its panel for the ARIA tabs pattern. */
export const tabId = (slug: string): string => `learn-tab-${slug}`
export const panelId = (slug: string): string => `learn-panel-${slug}`

export type StageState = 'completed' | 'in-progress' | 'not-started'

export interface StageProgress {
  done: number
  total: number
  xp: number
  state: StageState
}

/** Derived progress for one stage; nothing here is stored, it always follows the completed lesson ids. */
export const stageProgress = (
  trackId: TrackId,
  completedLessonIds: readonly string[],
  pool: readonly Lesson[] = lessons,
): StageProgress => {
  const stageLessons = pool.filter((lesson) => lesson.track === trackId)
  const done = stageLessons.filter((lesson) => completedLessonIds.includes(lesson.id)).length
  const total = stageLessons.length
  const xp = stageLessons.reduce((sum, lesson) => sum + lesson.xp, 0)
  const state: StageState = total > 0 && done === total ? 'completed' : done > 0 ? 'in-progress' : 'not-started'
  return { done, total, xp, state }
}
