import { describe, expect, it } from 'vitest'

import { lessons, tracks } from '../content'
import { nextIncompleteLesson, nextLessonAfter, pickedForYou, relatedLessonIds, resolveTab, stageProgress, tabSlugs, trackSlug } from './learnTabs'

const profile = (children: boolean | null, loans: boolean | null) => ({
  monthly_income_band: null,
  has_children: children,
  has_student_loans: loans,
})

describe('learnTabs', () => {
  it('derives slugs from track ids', () => {
    expect(tabSlugs()).toEqual(['you', ...tracks.map((track) => track.id.replace(/_/g, '-'))])
    expect(tabSlugs().slice(0, 3)).toEqual(['you', 'money-foundations', 'taxes-and-programs'])
    expect(tabSlugs()).toContain('goals-and-investing')
    expect(trackSlug(tracks[1].id)).toBe('taxes-and-programs')
  })

  it('falls back to You for missing or unknown values', () => {
    expect(resolveTab(null)).toBe('you')
    expect(resolveTab('nope')).toBe('you')
    expect(resolveTab('taxes-and-programs')).toBe('taxes-and-programs')
  })

  it('finds the first incomplete lesson in content order', () => {
    expect(nextIncompleteLesson([])?.id).toBe(lessons[0].id)
    expect(nextIncompleteLesson([lessons[0].id])?.id).toBe(lessons[1].id)
    expect(nextIncompleteLesson(lessons.map((lesson) => lesson.id))).toBeNull()
  })

  it('picks nothing without matching answers', () => {
    expect(pickedForYou(profile(null, null), [])).toEqual([])
    expect(pickedForYou(profile(false, false), [])).toEqual([])
    expect(relatedLessonIds(profile(null, null))).toEqual([])
  })

  it('picks the Trump lessons for children and deductions for student loans', () => {
    expect(pickedForYou(profile(true, null), []).map((lesson) => lesson.id)).toEqual([
      'trump-account-basics',
      'trump-account-children',
    ])
    expect(pickedForYou(profile(null, true), []).map((lesson) => lesson.id)).toEqual(['deductions-vs-credits'])
  })

  it('caps at two and mixes topics when both answers apply', () => {
    expect(pickedForYou(profile(true, true), []).map((lesson) => lesson.id)).toEqual([
      'trump-account-basics',
      'deductions-vs-credits',
    ])
  })

  it('drops completed lessons', () => {
    expect(pickedForYou(profile(true, null), ['trump-account-basics']).map((lesson) => lesson.id)).toEqual([
      'trump-account-children',
    ])
  })

  it('suggests the next incomplete lesson in the same track first', () => {
    const current = lessons[0]
    expect(nextLessonAfter(current, [current.id])?.id).toBe(lessons[1].id)
    expect(nextLessonAfter(current, [current.id, lessons[1].id])?.id).toBe(lessons[2].id)
  })

  it('does not return the current lesson even if it is not marked complete', () => {
    expect(nextLessonAfter(lessons[0], [])?.id).toBe(lessons[1].id)
  })

  it('falls back to the other track when the track is finished', () => {
    const track = lessons[0].track
    const finished = lessons.filter((lesson) => lesson.track === track).map((lesson) => lesson.id)
    const result = nextLessonAfter(lessons[0], finished)
    expect(result?.track).not.toBe(track)
    expect(result?.id).toBe(lessons.find((lesson) => lesson.track !== track)?.id)
  })

  it('returns null when nothing is left', () => {
    expect(nextLessonAfter(lessons[3], lessons.map((lesson) => lesson.id))).toBeNull()
    expect(nextLessonAfter(lessons[3], lessons.filter((lesson) => lesson.id !== lessons[3].id).map((lesson) => lesson.id))).toBeNull()
  })

  describe('stageProgress', () => {
    const stage = tracks[2]
    const stageLessons = lessons.filter((lesson) => lesson.track === stage.id)

    it('is not started with no completions', () => {
      const progress = stageProgress(stage.id, [])
      expect(progress).toEqual({
        done: 0,
        total: stageLessons.length,
        xp: stageLessons.reduce((sum, lesson) => sum + lesson.xp, 0),
        state: 'not-started',
      })
    })

    it('is in progress with some completions, ignoring lessons from other stages', () => {
      const progress = stageProgress(stage.id, [stageLessons[0].id, lessons[0].id])
      expect(progress.done).toBe(1)
      expect(progress.state).toBe('in-progress')
    })

    it('is completed once every lesson in the stage is done', () => {
      const progress = stageProgress(stage.id, stageLessons.map((lesson) => lesson.id))
      expect(progress.done).toBe(progress.total)
      expect(progress.state).toBe('completed')
    })
  })
})
