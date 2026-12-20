import { describe, expect, it } from 'vitest'

import type { IncomeBand, KeyFact, Lesson } from '../types'
import { facts, lessons, resolveFacts, tracks } from '.'
import { LEARN_DISCLAIMER, disclaimerFor, lessonStamp, professionalNoteFor, renderLessonBody, stageLabel } from '.'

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

// Figures that must not appear in evergreen lessons: a dollar sign, a percent sign, or a four-digit year.
const FIGURE_SYMBOLS = /[$%]|\b(?:19|20)\d{2}\b/
// Spelled-out amounts such as "5 percent" or "1,000 dollars". Three older lessons use them only as
// worked arithmetic examples (see ILLUSTRATIVE_EXAMPLE_IDS); every other evergreen lesson must avoid them.
const SPELLED_AMOUNTS = /\b\d[\d,.]*\s*(?:percent|dollars?)\b/i
const ILLUSTRATIVE_EXAMPLE_IDS: readonly string[] = ['budget-50-30-20', 'emergency-fund', 'compound-interest']

const evergreenFigureProblems = (lesson: Lesson, text: string): string[] => {
  const problems: string[] = []
  if (FIGURE_SYMBOLS.test(text)) problems.push('symbol or year')
  if (!ILLUSTRATIVE_EXAMPLE_IDS.includes(lesson.id) && SPELLED_AMOUNTS.test(text)) problems.push('spelled-out amount')
  return problems
}

const lessonText = (lesson: Lesson): string =>
  [
    lesson.title,
    ...renderLessonBody(lesson),
    ...lesson.quiz.flatMap((question) => [question.prompt, question.explanation, ...question.options]),
  ].join(' ')

const hostIsIrs = (url: string): boolean => {
  const host = new URL(url).hostname
  return host === 'irs.gov' || host.endsWith('.irs.gov')
}

// "not guaranteed" is allowed because it is a caution, not a promise.
const ABSOLUTE_PROMISE = /(?<!not )guaranteed|risk-free/

const BRAND_DENY_LIST = /turbotax|h&r block|vanguard|fidelity|schwab|robinhood|venmo|paypal|zelle|coinbase|cash app|credit karma|experian|equifax|transunion|nerdwallet|sallie mae|navient|geico|state farm/i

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
  it('keeps the 10 original spec titles first and in order', () => {
    expect(lessons.slice(0, 10).map((lesson) => lesson.title)).toEqual(EXPECTED_TITLES)
  })

  it('keeps the original ten lessons first with their XP unchanged', () => {
    expect(lessons.slice(0, 10).map((lesson) => lesson.xp)).toEqual([10, 10, 15, 15, 15, 15, 20, 20, 15, 15])
  })

  it('lists stages in fixed order, each with a title, blurb and learn line, and none empty', () => {
    expect(tracks.map((track) => track.order)).toEqual([...tracks.map((track) => track.order)].sort((a, b) => a - b))
    tracks.forEach((track) => {
      expect(track.title.length).toBeGreaterThan(0)
      expect(track.summary.length).toBeGreaterThan(0)
      expect(track.learnLine.length).toBeGreaterThan(0)
      expect(lessons.some((lesson) => lesson.track === track.id)).toBe(true)
    })
    lessons.forEach((lesson) => expect(tracks.map((track) => track.id)).toContain(lesson.track))
  })

  it('ships the paychecks and credit stage with five lessons worth 80 XP', () => {
    const stageLessons = lessons.filter((lesson) => lesson.track === 'paychecks_and_credit')
    expect(stageLessons.map((lesson) => lesson.xp)).toEqual([15, 20, 15, 15, 15])
    expect(stageLessons.reduce((total, lesson) => total + lesson.xp, 0)).toBe(80)
    expect(stageLessons.map((lesson) => lesson.claims)).toEqual([
      'irs-confirmed',
      'irs-confirmed',
      'evergreen',
      'evergreen',
      'evergreen',
    ])
  })

  it('ships stages 4 and 5 with their lesson counts and XP, and 25 lessons worth 400 XP overall', () => {
    const stageTotals = (trackId: string) => {
      const stageLessons = lessons.filter((lesson) => lesson.track === trackId)
      return [stageLessons.length, stageLessons.reduce((total, lesson) => total + lesson.xp, 0)]
    }
    expect(stageTotals('debt_and_student_loans')).toEqual([4, 70])
    expect(stageTotals('goals_and_investing')).toEqual([6, 100])
    expect(tracks).toHaveLength(5)
    expect(lessons).toHaveLength(25)
    expect(lessons.reduce((total, lesson) => total + lesson.xp, 0)).toBe(400)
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

  it.each(lessons.map((lesson) => [lesson.id, lesson] as const))(
    '%s has sources, a claims value and a reviewed date',
    (_id, lesson) => {
      expect(lesson.sources.length).toBeGreaterThan(0)
      lesson.sources.forEach((source) => expect(source.url.startsWith('https://')).toBe(true))
      expect(['irs-confirmed', 'evergreen']).toContain(lesson.claims)
      expect(lesson.lastReviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    },
  )

  it('exposes the disclaimers, notes and stamps', () => {
    const evergreen = lessons.find((lesson) => lesson.claims === 'evergreen')!
    const irs = lessons.find((lesson) => lesson.claims === 'irs-confirmed')!
    expect(LEARN_DISCLAIMER).toBe('General education, not tax or legal advice')
    expect(disclaimerFor(lessons.find((lesson) => lesson.track === 'taxes_and_programs')!)).toBe(LEARN_DISCLAIMER)
    expect(disclaimerFor(lessons.find((lesson) => lesson.track === 'money_foundations')!)).toBe(
      'General education, not financial, tax, or legal advice',
    )
    expect(lessonStamp(evergreen)).toBe(`Last reviewed ${evergreen.lastReviewed}`)
    expect(lessonStamp(irs)).toBe(`Tax year ${irs.taxYear}, last reviewed ${irs.lastReviewed}`)
  })

  it('maps professional notes to their copy and returns null when absent', () => {
    const base = lessons[0]
    expect(professionalNoteFor(base)).toBeNull()
    expect(professionalNoteFor({ ...base, professionalNote: 'qualified_professional' })).toBe(
      'This is general information. For your own situation, talk to a qualified professional.',
    )
    expect(professionalNoteFor({ ...base, professionalNote: 'trust_rules_vary' })).toContain('Trust rules vary')
  })

  it('labels a stage by its fixed order over the stages shown', () => {
    expect(stageLabel('money_foundations')).toBe(`Stage 1 of ${tracks.length}`)
    expect(stageLabel('taxes_and_programs')).toBe(`Stage 2 of ${tracks.length}`)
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

  it('keeps dollar and year figures out of raw lesson prose; they come only from facts', () => {
    lessons.forEach((lesson) => {
      const raw = [...lesson.body, ...lesson.quiz.flatMap((q) => [q.prompt, q.explanation, ...q.options])].join(' ')
      expect(raw).not.toMatch(/\$/)
      expect(raw).not.toMatch(/\b(19|20)\d{2}\b/)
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

describe('claims', () => {
  const evergreenLessons = lessons.filter((lesson) => lesson.claims === 'evergreen')
  const irsLessons = lessons.filter((lesson) => lesson.claims === 'irs-confirmed')

  it('splits the catalog into evergreen and irs-confirmed lessons', () => {
    expect(evergreenLessons.length + irsLessons.length).toBe(lessons.length)
  })

  it.each(evergreenLessons.map((lesson) => [lesson.id, lesson] as const))(
    '%s (evergreen) is free of figures and fact tokens',
    (_id, lesson) => {
      expect(lesson.factIds).toEqual([])
      expect(lesson.taxYear).toBeUndefined()
      expect(evergreenFigureProblems(lesson, lessonText(lesson))).toEqual([])
    },
  )

  it.each(irsLessons.map((lesson) => [lesson.id, lesson] as const))(
    '%s (irs-confirmed) has a tax year and irs.gov facts',
    (_id, lesson) => {
      expect(lesson.taxYear).toBeGreaterThan(2000)
      expect(lesson.factIds.length).toBeGreaterThan(0)
      lesson.factIds.forEach((factId) => expect(hostIsIrs(facts[factId].sourceUrl)).toBe(true))
    },
  )

  it('keeps every fact on irs.gov or a subdomain', () => {
    Object.entries(facts).forEach(([factId, fact]) => {
      expect(hostIsIrs(fact.sourceUrl), factId).toBe(true)
    })
  })

  describe('figure detection fixtures', () => {
    const fixtureLesson = { ...lessons[0], id: 'fixture' }

    it.each([
      ['a dollar amount', 'Pay $50 a month'],
      ['a percent sign', 'Rates near 5% are common'],
      ['a year', 'Rules changed in 2024'],
      ['a spelled-out percent', 'It grows 5 percent a year'],
      ['a spelled-out dollar amount', 'Save 1,000 dollars first'],
    ])('flags %s', (_name, text) => {
      expect(evergreenFigureProblems(fixtureLesson, text).length).toBeGreaterThan(0)
    })

    it.each([
      ['plain prose', 'Pay on time and keep balances low'],
      ['a form number', 'Send Form 4547 or a 1099 form'],
      ['a ratio label', 'Use the 50/30/20 split'],
      ['small counts', 'Check 3 sources and ask 2 questions'],
    ])('allows %s', (_name, text) => {
      expect(evergreenFigureProblems(fixtureLesson, text)).toEqual([])
    })

    it('allows spelled-out worked examples only for the listed lessons', () => {
      const worked = 'Say 1,000 dollars earns 5 percent'
      expect(evergreenFigureProblems({ ...fixtureLesson, id: 'compound-interest' }, worked)).toEqual([])
      expect(evergreenFigureProblems({ ...fixtureLesson, id: 'compound-interest' }, '$5')).toEqual(['symbol or year'])
    })
  })
})

describe('copy rules', () => {
  it('has no em-dashes in any lesson, stage, fact or disclaimer text', () => {
    const all = JSON.stringify({ lessons, tracks, facts, LEARN_DISCLAIMER })
    expect(all).not.toContain('\u2014')
  })

  it.each(lessons.map((lesson) => [lesson.id, lesson] as const))('%s avoids brand names and absolute promises', (_id, lesson) => {
    const text = lessonText(lesson)
    expect(text).not.toMatch(BRAND_DENY_LIST)
    expect(text.toLowerCase()).not.toMatch(ABSOLUTE_PROMISE)
  })

  it('does not tell learners what they should or must do in any stage', () => {
    // trump-account-children states an IRS filing requirement ("You must elect ... by submitting the form"), not advice.
    lessons
      .filter((lesson) => lesson.id !== 'trump-account-children')
      .forEach((lesson) => expect(lessonText(lesson).toLowerCase()).not.toMatch(/you should|you must/))
  })

  it('uses the lesson tax year for every fact an irs-confirmed lesson cites', () => {
    lessons
      .filter((lesson) => lesson.claims === 'irs-confirmed')
      .forEach((lesson) =>
        lesson.factIds.forEach((factId) => expect(facts[factId].taxYear, `${lesson.id} cites ${factId}`).toBe(lesson.taxYear)),
      )
  })

  it('detects the deny list on fixtures', () => {
    expect('Open an account at Vanguard').toMatch(BRAND_DENY_LIST)
    expect('Open a savings account').not.toMatch(BRAND_DENY_LIST)
    expect('A guaranteed return').toMatch(ABSOLUTE_PROMISE)
    expect('A risk-free option').toMatch(ABSOLUTE_PROMISE)
    expect('Returns are not guaranteed').not.toMatch(ABSOLUTE_PROMISE)
  })
})

describe('IncomeBand type', () => {
  it('accepts the five band values', () => {
    const bands: IncomeBand[] = ['under_2k', '2k_4k', '4k_6k', '6k_9k', '9k_plus']
    expect(bands).toHaveLength(5)
  })
})
