import { describe, expect, it } from 'vitest'
import { lessons, tracks } from '../content'
import { LEVELS, deriveBadges, deriveXp, levelForXp } from './learnLevels'

describe('deriveXp', () => {
  it('sums completed lesson XP once per lesson', () => {
    const first = lessons[0]
    expect(deriveXp([first.id, first.id, 'unknown'])).toBe(first.xp)
    expect(deriveXp([])).toBe(0)
  })

  it('totals the whole catalog', () => {
    expect(deriveXp(lessons.map((lesson) => lesson.id))).toBe(lessons.reduce((sum, l) => sum + l.xp, 0))
  })
})

describe('levelForXp', () => {
  it.each([
    [0, 'Sprout'],
    [19, 'Sprout'],
    [20, 'Seedling'],
    [59, 'Seedling'],
    [60, 'Sapling'],
    [104, 'Sapling'],
    [105, 'Young tree'],
    [134, 'Young tree'],
    [135, 'Money tree'],
  ])('maps %i XP to %s', (xp, name) => {
    expect(levelForXp(xp).level.name).toBe(name)
  })

  it('reaches Money tree only with most of the catalog', () => {
    const total = deriveXp(lessons.map((lesson) => lesson.id))
    expect(levelForXp(total).level.id).toBe('money_tree')
    expect(LEVELS[4].minXp).toBeGreaterThan(total / 2)
    expect(LEVELS[4].minXp).toBeLessThanOrEqual(total)
  })

  it('reports progress toward the next level', () => {
    const progress = levelForXp(40)
    expect(progress.next?.name).toBe('Sapling')
    expect(progress.fractionToNext).toBeCloseTo(0.5)
    expect(levelForXp(500).fractionToNext).toBe(1)
    expect(levelForXp(500).next).toBeNull()
    expect(levelForXp(-5).xp).toBe(0)
  })
})

describe('deriveBadges', () => {
  it('awards nothing with no progress', () => {
    expect(deriveBadges([])).toEqual([])
  })

  it('awards first lesson', () => {
    expect(deriveBadges([lessons[0].id]).map((badge) => badge.id)).toEqual(['first_lesson'])
  })

  it('awards track finished when every lesson in a track is complete', () => {
    const trackLessons = lessons.filter((lesson) => lesson.track === tracks[0].id).map((l) => l.id)
    expect(deriveBadges(trackLessons).map((badge) => badge.id)).toContain('track_finished')
  })

  it('awards quiz first try only for a completed lesson', () => {
    const id = lessons[0].id
    expect(deriveBadges([id], [id]).map((badge) => badge.id)).toContain('quiz_first_try')
    expect(deriveBadges([], [id])).toEqual([])
  })
})
