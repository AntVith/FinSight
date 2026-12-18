import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import * as client from '../api/client'
import { LEARN_DISCLAIMER, lessons } from '../content'
import { LearnContext } from '../context/LearnContext'
import type { LearnContextValue } from '../context/LearnContext'
import { makeLearnValue } from '../test/learn'
import { levelForXp } from '../utils/learnLevels'
import { DashboardLearn } from './DashboardLearn'

vi.mock('../api/client')

const renderLearn = (overrides: Partial<LearnContextValue> = {}, path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <LearnContext.Provider value={makeLearnValue(overrides)}>
        <DashboardLearn />
      </LearnContext.Provider>
    </MemoryRouter>,
  )

const lessonLinks = (): HTMLElement[] =>
  screen.getAllByRole('link').filter((link) => (link.getAttribute('href') ?? '').startsWith('/dashboard/learn/'))

const trackTitles = (name: string): string[] =>
  within(screen.getByRole('region', { name }))
    .getAllByRole('link')
    .map((link) => link.textContent ?? '')

describe('DashboardLearn', () => {
  beforeEach(() => {
    vi.mocked(client.fetchAccounts).mockResolvedValue([])
    vi.mocked(client.fetchInsightTrends).mockResolvedValue({ months: [] })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('scrolls to the about-you section when the URL hash targets it', () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    renderLearn({}, '/dashboard/learn#about-you')
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
  })

  it('does not scroll without a hash', () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    renderLearn()
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('renders every lesson grouped by track with the disclaimer', () => {
    renderLearn()
    expect(lessonLinks()).toHaveLength(lessons.length)
    expect(screen.getByRole('region', { name: 'Money foundations' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Taxes and programs' })).toBeInTheDocument()
    expect(screen.getByText(LEARN_DISCLAIMER)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Sprout' })).toBeInTheDocument()
  })

  it('shows level, progress and completed counts', () => {
    renderLearn({ completedLessonIds: ['debit-vs-credit'], xp: 10, levelProgress: levelForXp(10) })
    expect(screen.getByText(/Sprout, 10 XP/)).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByText('1 of 6 completed')).toBeInTheDocument()
    expect(screen.getByText('Completed')).toBeInTheDocument()
  })

  it('keeps catalog order when has_children is not true', () => {
    renderLearn()
    expect(trackTitles('Taxes and programs')[0]).toContain('Trump')
  })

  it('moves Trump account lessons first when has_children is true', () => {
    renderLearn({ profile: { monthly_income_band: null, has_children: true, has_student_loans: null } })
    const titles = trackTitles('Taxes and programs')
    expect(titles[0]).toContain('Trump')
    expect(titles[1]).toContain('Trump')
    expect(screen.getAllByText('Related to your answer')).toHaveLength(2)
  })

  it('shows a loading state', () => {
    renderLearn({ status: 'loading' })
    expect(screen.getByRole('status')).toHaveTextContent('Loading your progress')
  })

  it('shows a retryable error without hiding lessons', () => {
    renderLearn({ status: 'error' })
    expect(screen.getByRole('alert')).toHaveTextContent('You can still read every lesson')
    expect(lessonLinks()).toHaveLength(lessons.length)
  })

  it('shows save errors and the about you prompts', () => {
    renderLearn({ saveError: 'Could not save your answers. Try again.' })
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save your answers')
    expect(screen.getByText('Add your income to get the most out of Learn')).toBeInTheDocument()
  })
})
