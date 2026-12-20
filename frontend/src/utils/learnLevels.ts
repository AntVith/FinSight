import { lessons } from '../content'

export interface LearnLevel {
  id: 'sprout' | 'seedling' | 'sapling' | 'young_tree' | 'money_tree' | 'grove' | 'orchard' | 'forest'
  name: string
  minXp: number
}

/**
 * The first five thresholds are unchanged so nobody is demoted when stages are added (Money tree
 * stays at 135). Grove, Orchard and Forest extend the ladder against the larger catalog.
 */
export const LEVELS: readonly LearnLevel[] = [
  { id: 'sprout', name: 'Sprout', minXp: 0 },
  { id: 'seedling', name: 'Seedling', minXp: 20 },
  { id: 'sapling', name: 'Sapling', minXp: 60 },
  { id: 'young_tree', name: 'Young tree', minXp: 105 },
  { id: 'money_tree', name: 'Money tree', minXp: 135 },
  { id: 'grove', name: 'Grove', minXp: 215 },
  { id: 'orchard', name: 'Orchard', minXp: 300 },
  { id: 'forest', name: 'Forest', minXp: 380 },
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
  id: 'first_lesson' | 'track_finished'
  name: string
}

/** Badges derived from progress, never stored. */
export const deriveBadges = (completedLessonIds: readonly string[]): LearnBadge[] => {
  const completed = new Set(completedLessonIds)
  const badges: LearnBadge[] = []
  if (lessons.some((lesson) => completed.has(lesson.id))) {
    badges.push({ id: 'first_lesson', name: 'First lesson' })
  }
  const trackIds = new Set(lessons.map((lesson) => lesson.track))
  const finishedTrack = [...trackIds].some((trackId) =>
    lessons.filter((lesson) => lesson.track === trackId).every((lesson) => completed.has(lesson.id)),
  )
  if (finishedTrack) badges.push({ id: 'track_finished', name: 'Stage finished' })
  return badges
}
