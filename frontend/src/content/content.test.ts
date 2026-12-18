import { describe, expect, it } from 'vitest'

import type { IncomeBand, KeyFact, Lesson } from '../types'
import { facts, lessons, resolveFacts, tracks } from '.'
import { LEARN_DISCLAIMER, lessonStamp, renderLessonBody } from '.'

const MAX_AGE_DAYS = 120
const DAY_MS = 24 * 60 * 60 * 1000

const lessonAgeDays = (lesson: Lesson, now: Date): number =>
  (now.getTime() - new Date(`${lesson.lastReviewed}T00:00:00Z`).getTime()) / DAY_MS

const staleLessons = (lessonList: Lesson[], now: Date): string[] =>
  lessonList.filter((lesson) => lessonAgeDays(lesson, now) > MAX_AGE_DAYS).map((lesson) => lesson.id)

const invalidFacts = (factTable: Record<string, KeyFact>): string[] =>
  Object.entries(factTable)
    .filter(([, fact]) => !fact.taxYear || !fact.sourceUrl.startsWith('https://'))
    .map(([factId]) => factId)

const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length

const EXPECTED_TITLES = [
  'Debit cards vs credit cards',
  'Checking, savings, and other account types',
  'Budgeting with the 50/30/20 rule',
  'Build your emergency fund',
  'Spot scams and protect your accounts',
  'How compound interest works',
  'What a Trump account is',
  'Trump accounts for children: seed money and contribution limit',
  'Your tax-year checklist: what to gather',
  'Deductions vs credits: the common ones',
]

describe('lesson catalog', () => {
  it('has exactly the 10 spec titles in order', () => {
    expect(lessons.map((lesson) => lesson.title)).toEqual(EXPECTED_TITLES)
  })

  it('has two tracks holding 6 and 4 lessons', () => {
    expect(tracks).toHaveLength(2)
    expect(lessons.filter((lesson) => lesson.track === 'money_foundations')).toHaveLength(6)
    expect(lessons.filter((lesson) => lesson.track === 'taxes_and_programs')).toHaveLength(4)
  })

  it('uses unique ids and positive fixed XP', () => {
    expect(new Set(lessons.map((lesson) => lesson.id)).size).toBe(lessons.length)
    lessons.forEach((lesson) => expect(lesson.xp).toBeGreaterThan(0))
  })

  it.each(lessons.map((lesson) => [lesson.id, lesson] as const))('%s has a valid quiz', (_id, lesson) => {
    expect(lesson.quiz).toHaveLength(3)
    lesson.quiz.forEach((question) => {
      expect(question.options.length).toBeGreaterThanOrEqual(2)
      expect(question.correctIndex).toBeGreaterThanOrEqual(0)
      expect(question.correctIndex).toBeLessThan(question.options.length)
      expect(question.explanation.length).toBeGreaterThan(0)
    })
  })

  it.each(lessons.map((lesson) => [lesson.id, lesson] as const))('%s body is 150 to 300 words', (_id, lesson) => {
    const words = wordCount(renderLessonBody(lesson).join(' '))
    expect(words).toBeGreaterThanOrEqual(150)
    expect(words).toBeLessThanOrEqual(300)
  })

  it('has sources, tax year 2026, and a reviewed date on every lesson', () => {
    lessons.forEach((lesson) => {
      expect(lesson.sources.length).toBeGreaterThan(0)
      lesson.sources.forEach((source) => expect(source.url.startsWith('https://')).toBe(true))
      expect(lesson.taxYear).toBe(2026)
      expect(lesson.lastReviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })
  })

  it('exposes the disclaimer and a stamp', () => {
    expect(LEARN_DISCLAIMER).toBe('General education, not tax or legal advice')
    expect(lessonStamp(lessons[0])).toBe(`Tax year 2026, last reviewed ${lessons[0].lastReviewed}`)
  })
})

describe('freshness', () => {
  it('passes for the shipped lessons today', () => {
    expect(staleLessons(lessons, new Date())).toEqual([])
  })

  it('flags a lesson older than 120 days with an injected now', () => {
    const lesson = lessons[0]
    const justInside = new Date(new Date(`${lesson.lastReviewed}T00:00:00Z`).getTime() + MAX_AGE_DAYS * DAY_MS)
    const justOutside = new Date(justInside.getTime() + DAY_MS)
    expect(staleLessons([lesson], justInside)).toEqual([])
    expect(staleLessons([lesson], justOutside)).toEqual([lesson.id])
  })

  it('requires taxYear and sourceUrl on every fact', () => {
    expect(invalidFacts(facts)).toEqual([])
    expect(invalidFacts({ bad: { label: 'x', value: 'y', taxYear: 0, sourceUrl: '' } })).toEqual(['bad'])
  })
})

describe('facts rendering', () => {
  it('resolves every fact reference and declares it in factIds', () => {
    lessons.forEach((lesson) => {
      const referenced = lesson.body.flatMap((paragraph) =>
        [...paragraph.matchAll(/\{\{fact:([a-z0-9_]+)\}\}/g)].map((match) => match[1])
      )
      referenced.forEach((factId) => {
        expect(facts[factId]).toBeDefined()
        expect(lesson.factIds).toContain(factId)
      })
      lesson.factIds.forEach((factId) => expect(facts[factId]).toBeDefined())
      expect(renderLessonBody(lesson).join(' ')).not.toContain('{{')
    })
  })

  it('changes rendered text when a Trump account fact changes', () => {
    const lesson = lessons.find((candidate) => candidate.id === 'trump-account-children')!
    const changedFacts: Record<string, KeyFact> = {
      ...facts,
      trump_annual_limit: { ...facts.trump_annual_limit, value: 'TEST-LIMIT' },
    }
    const original = lesson.body.map((paragraph) => resolveFacts(paragraph)).join(' ')
    const changed = lesson.body.map((paragraph) => resolveFacts(paragraph, changedFacts)).join(' ')
    expect(original).toContain(facts.trump_annual_limit.value)
    expect(changed).toContain('TEST-LIMIT')
    expect(changed).not.toBe(original)
  })

  it('throws on an unknown fact id', () => {
    expect(() => resolveFacts('{{fact:missing}}')).toThrow('unknown fact id')
  })

  it('keeps dollar and year figures out of lesson prose', () => {
    lessons.forEach((lesson) => {
      const text = [...lesson.body, ...lesson.quiz.flatMap((q) => [q.prompt, q.explanation, ...q.options])].join(' ')
      expect(text).not.toMatch(/\$/)
      expect(text).not.toMatch(/\b(19|20)\d{2}\b/)
    })
  })

  it('renders the confirmed 2026 standard deduction figures in the deductions lesson', () => {
    const lesson = lessons.find((candidate) => candidate.id === 'deductions-vs-credits')!
    const rendered = renderLessonBody(lesson).join(' ')
    ;['$16,100', '$32,200', '$24,150'].forEach((figure) => expect(rendered).toContain(figure))
    expect(facts.standard_deduction_joint.taxYear).toBe(2026)
    expect(facts.standard_deduction_joint.sourceUrl).toContain('irs.gov/newsroom')
  })

  it('states the U.S. citizen condition and the Form 4547 election in Trump facts', () => {
    expect(facts.trump_seed_eligibility.value).toContain('U.S. citizens')
    const childrenLesson = lessons.find((candidate) => candidate.id === 'trump-account-children')!
    expect(renderLessonBody(childrenLesson).join(' ')).toContain('elect the one-time contribution by submitting Form 4547')
  })

  it('limits Trump account lessons to confirmed facts', () => {
    const trumpText = lessons
      .filter((lesson) => lesson.id.startsWith('trump-account'))
      .flatMap((lesson) => renderLessonBody(lesson))
      .join(' ')
      .toLowerCase()
    ;['withdraw', 'age 18', 'invest', 'deadline'].forEach((term) => expect(trumpText).not.toContain(term))
  })
})

describe('copy rules', () => {
  it('has no em-dashes or brand names', () => {
    const all = JSON.stringify({ lessons, tracks, facts, LEARN_DISCLAIMER })
    expect(all).not.toContain('\u2014')
    expect(all.toLowerCase()).not.toMatch(/turbotax|h&r block|vanguard|fidelity|robinhood|venmo|paypal/)
  })
})

describe('IncomeBand type', () => {
  it('accepts the five band values', () => {
    const bands: IncomeBand[] = ['under_2k', '2k_4k', '4k_6k', '6k_9k', '9k_plus']
    expect(bands).toHaveLength(5)
  })
})
