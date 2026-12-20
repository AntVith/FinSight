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
    [150, 'Money tree'],
    [214, 'Money tree'],
    [215, 'Grove'],
    [299, 'Grove'],
    [300, 'Orchard'],
    [379, 'Orchard'],
    [380, 'Forest'],
    [1000, 'Forest'],
  ])('maps %i XP to %s', (xp, name) => {
    expect(levelForXp(xp).level.name).toBe(name)
  })

  it('keeps the first five thresholds and strictly increases them', () => {
    expect(LEVELS.map((level) => level.minXp)).toEqual([0, 20, 60, 105, 135, 215, 300, 380])
    LEVELS.slice(1).forEach((level, index) => expect(level.minXp).toBeGreaterThan(LEVELS[index].minXp))
  })

  it('never demotes a learner at the full pre-stage catalog total of 150 XP', () => {
    expect(levelForXp(150).level.id).toBe('money_tree')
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

  it('awards stage finished when every lesson in a stage is complete', () => {
    const trackLessons = lessons.filter((lesson) => lesson.track === tracks[0].id).map((l) => l.id)
    expect(deriveBadges(trackLessons).map((badge) => badge.id)).toContain('track_finished')
  })

  it('never awards a first-try badge', () => {
    const everyBadge = deriveBadges(lessons.map((lesson) => lesson.id)).map((badge) => badge.id)
    expect(everyBadge).toEqual(['first_lesson', 'track_finished'])
  })
})
