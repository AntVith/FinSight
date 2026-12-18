import { lessons } from '../content'

export interface LearnLevel {
  id: 'sprout' | 'seedling' | 'sapling' | 'young_tree' | 'money_tree'
  name: string
  minXp: number
}

/**
 * Thresholds sit against a 150 XP catalog: Money tree needs 135, so a learner
 * must finish most of the 10 lessons (all but one of the smaller ones).
 */
export const LEVELS: readonly LearnLevel[] = [
  { id: 'sprout', name: 'Sprout', minXp: 0 },
  { id: 'seedling', name: 'Seedling', minXp: 20 },
  { id: 'sapling', name: 'Sapling', minXp: 60 },
  { id: 'young_tree', name: 'Young tree', minXp: 105 },
  { id: 'money_tree', name: 'Money tree', minXp: 135 },
]

/** Sums XP of completed lessons found in the catalog; unknown or repeated ids add nothing. */
export const deriveXp = (completedLessonIds: readonly string[]): number => {
  const unique = new Set(completedLessonIds)
  return lessons.reduce((total, lesson) => (unique.has(lesson.id) ? total + lesson.xp : total), 0)
}

export interface LevelProgress {
  level: LearnLevel
  next: LearnLevel | null
  xp: number
  /** 0 to 1 progress toward the next level; 1 at the top level. */
  fractionToNext: number
}

/** Level, next level and progress fraction for an XP total. */
export const levelForXp = (xp: number): LevelProgress => {
  const safeXp = Math.max(0, xp)
  let index = 0
  LEVELS.forEach((candidate, candidateIndex) => {
    if (safeXp >= candidate.minXp) index = candidateIndex
  })
  const level = LEVELS[index]
  const next = LEVELS[index + 1] ?? null
  const fractionToNext = next ? (safeXp - level.minXp) / (next.minXp - level.minXp) : 1
  return { level, next, xp: safeXp, fractionToNext }
}

export interface LearnBadge {
  id: 'first_lesson' | 'track_finished' | 'quiz_first_try'
  name: string
}

/**
 * Badges derived from progress, never stored. `firstTryQuizLessonIds` lists
 * lessons whose quiz was answered correctly on the first attempt.
 */
export const deriveBadges = (
  completedLessonIds: readonly string[],
  firstTryQuizLessonIds: readonly string[] = [],
): LearnBadge[] => {
  const completed = new Set(completedLessonIds)
  const badges: LearnBadge[] = []
  if (lessons.some((lesson) => completed.has(lesson.id))) {
    badges.push({ id: 'first_lesson', name: 'First lesson' })
  }
  const trackIds = new Set(lessons.map((lesson) => lesson.track))
  const finishedTrack = [...trackIds].some((trackId) =>
    lessons.filter((lesson) => lesson.track === trackId).every((lesson) => completed.has(lesson.id)),
  )
  if (finishedTrack) badges.push({ id: 'track_finished', name: 'Track finished' })
  if (firstTryQuizLessonIds.some((lessonId) => completed.has(lessonId))) {
    badges.push({ id: 'quiz_first_try', name: 'Quiz first try' })
  }
  return badges
}
