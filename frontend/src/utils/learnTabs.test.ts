import { describe, expect, it } from 'vitest'

import { lessons, tracks } from '../content'
import { nextIncompleteLesson, pickedForYou, relatedLessonIds, resolveTab, tabSlugs, trackSlug } from './learnTabs'

const profile = (children: boolean | null, loans: boolean | null) => ({
  monthly_income_band: null,
  has_children: children,
  has_student_loans: loans,
})

describe('learnTabs', () => {
  it('derives slugs from track ids', () => {
    expect(tabSlugs()).toEqual(['you', 'money-foundations', 'taxes-and-programs'])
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
})
