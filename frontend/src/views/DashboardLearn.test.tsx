import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import * as client from '../api/client'
import { disclaimerFor, lessons, tracks } from '../content'
import { LearnContext } from '../context/LearnContext'
import type { LearnContextValue } from '../context/LearnContext'
import { makeLearnValue } from '../test/learn'
import { levelForXp } from '../utils/learnLevels'
import { DashboardLearn } from './DashboardLearn'

vi.mock('../api/client')

const moneyLessons = lessons.filter((lesson) => lesson.track === 'money_foundations')

const renderLearn = (overrides: Partial<LearnContextValue> = {}, path = '/dashboard/learn') => {
  const router = createMemoryRouter(
    [
      { path: '/before', element: <p>Before</p> },
      { path: '/dashboard/learn', element: <DashboardLearn /> },
    ],
    { initialEntries: ['/before', path], initialIndex: 1 },
  )
  render(
    <LearnContext.Provider value={makeLearnValue(overrides)}>
      <RouterProvider router={router} />
    </LearnContext.Provider>,
  )
  return router
}

const tab = (name: RegExp | string) => screen.getByRole('tab', { name })

const lastTrackTab = new RegExp(`^${tracks[tracks.length - 1].title}`)

describe('DashboardLearn', () => {
  beforeEach(() => {
    vi.mocked(client.fetchAccounts).mockResolvedValue([])
    vi.mocked(client.fetchInsightTrends).mockResolvedValue({ months: [] })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('tab strip', () => {
    it('opens on You with one tab per stage and the level name badge', () => {
      renderLearn()
      const tabs = screen.getAllByRole('tab')
      expect(tabs).toHaveLength(tracks.length + 1)
      expect(tab(/^You/)).toHaveAttribute('aria-selected', 'true')
      expect(tab(/^You/)).toHaveTextContent('Sprout')
      expect(tab(/^Money foundations/)).toBeInTheDocument()
      expect(tab(/^Taxes and programs/)).toBeInTheDocument()
    })

    it('also defaults to You for a user with progress', () => {
      renderLearn({ completedLessonIds: ['debit-vs-credit'], xp: 10, levelProgress: levelForXp(10) })
      expect(tab(/^You/)).toHaveAttribute('aria-selected', 'true')
    })

    it('honors ?tab= and falls back to You for unknown values', () => {
      renderLearn({}, '/dashboard/learn?tab=taxes-and-programs')
      expect(tab(/^Taxes and programs/)).toHaveAttribute('aria-selected', 'true')
    })

    it('treats an unknown ?tab= value as You', () => {
      renderLearn({}, '/dashboard/learn?tab=bogus')
      expect(tab(/^You/)).toHaveAttribute('aria-selected', 'true')
    })

    it('selects on click and replaces history so Back leaves Learn', async () => {
      const user = userEvent.setup()
      const router = renderLearn()
      await user.click(tab(/^Money foundations/))
      expect(tab(/^Money foundations/)).toHaveAttribute('aria-selected', 'true')
      expect(router.state.location.search).toBe('?tab=money-foundations')
      expect(router.state.historyAction).toBe('REPLACE')
      await act(async () => {
        await router.navigate(-1)
      })
      expect(router.state.location.pathname).toBe('/before')
    })

    it('moves focus and selection with arrows, Home and End, wrapping around', async () => {
      const user = userEvent.setup()
      renderLearn()
      tab(/^You/).focus()
      await user.keyboard('{ArrowRight}')
      expect(tab(/^Money foundations/)).toHaveFocus()
      expect(tab(/^Money foundations/)).toHaveAttribute('aria-selected', 'true')
      await user.keyboard('{End}')
      expect(tab(lastTrackTab)).toHaveAttribute('aria-selected', 'true')
      await user.keyboard('{ArrowRight}')
      expect(tab(/^You/)).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(tab(lastTrackTab)).toHaveFocus()
      await user.keyboard('{Home}')
      expect(tab(/^You/)).toHaveAttribute('aria-selected', 'true')
    })

    it('uses roving tabindex and wires each tab to a labelled panel, showing only the selected one', () => {
      renderLearn({}, '/dashboard/learn?tab=money-foundations')
      screen.getAllByRole('tab').forEach((element) => {
        const selected = element.getAttribute('aria-selected') === 'true'
        expect(element).toHaveAttribute('tabindex', selected ? '0' : '-1')
        const panel = document.getElementById(element.getAttribute('aria-controls') ?? '')
        expect(panel).toHaveAttribute('role', 'tabpanel')
        expect(panel).toHaveAttribute('aria-labelledby', element.id)
        expect(panel).toHaveAttribute('tabindex', '0')
        expect(panel?.hidden).toBe(!selected)
      })
      expect(screen.getAllByRole('tabpanel')).toHaveLength(1)
    })

    it('exposes each track count as text', () => {
      renderLearn({ completedLessonIds: moneyLessons.slice(0, 4).map((lesson) => lesson.id) })
      expect(tab(/^Money foundations/)).toHaveTextContent('4 of 6 completed')
      expect(tab(/^Taxes and programs/)).toHaveTextContent('0 of 4 completed')
    })

    it('renders labels without counts while progress loads', () => {
      renderLearn({ status: 'loading' })
      expect(tab(/^Money foundations/)).not.toHaveTextContent('completed')
      expect(screen.getByRole('status')).toHaveTextContent('Loading your progress')
      expect(screen.queryByRole('region', { name: 'Your level' })).not.toBeInTheDocument()
    })

    it('loading skeleton mirrors the hero with gradient frame and pulsing placeholders', () => {
      renderLearn({ status: 'loading' })
      const skeleton = screen.getByRole('status')
      expect(skeleton).toHaveClass('bg-gradient-to-br')
      expect(skeleton.querySelectorAll('.motion-safe\\:animate-pulse').length).toBeGreaterThanOrEqual(6)
    })

    it('hero uses the brand gradient band', () => {
      renderLearn({})
      expect(screen.getByRole('region', { name: 'Your level' })).toHaveClass('bg-gradient-to-br', 'from-brand-50')
    })
  })

  describe('anchors', () => {
    it('scrolls to About you for ?tab=you#about-you', async () => {
      const scrollIntoView = vi.fn()
      Element.prototype.scrollIntoView = scrollIntoView
      renderLearn({}, '/dashboard/learn?tab=you#about-you')
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
    })

    it('scrolls for a bare #about-you because You is the default tab', async () => {
      const scrollIntoView = vi.fn()
      Element.prototype.scrollIntoView = scrollIntoView
      renderLearn({}, '/dashboard/learn#about-you')
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
    })

    it('does not scroll without a hash', () => {
      const scrollIntoView = vi.fn()
      Element.prototype.scrollIntoView = scrollIntoView
      renderLearn()
      expect(scrollIntoView).not.toHaveBeenCalled()
    })
  })

  describe('You tab', () => {
    it('orders sections for a phone: level, badges, about you, picked for you, your numbers', () => {
      renderLearn({ profile: { monthly_income_band: null, has_children: true, has_student_loans: null } })
      const names = ['Your level', 'About you', 'Picked for you', 'Your numbers']
      const positions = names.map((name) => screen.getByRole('region', { name }))
      positions.slice(1).forEach((section, index) => {
        expect(positions[index].compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      })
      expect(screen.getAllByRole('img', { name: 'Sprout' }).length).toBeGreaterThan(0)
    })

    it('puts badges and the resume panel inside the single level hero', () => {
      renderLearn({ completedLessonIds: [lessons[0].id], xp: 10, levelProgress: levelForXp(10), profile: { monthly_income_band: null, has_children: true, has_student_loans: null } })
      const hero = screen.getByRole('region', { name: 'Your level' })
      expect(hero).toContainElement(screen.getByRole('region', { name: 'Badges' }))
      expect(within(hero).getByRole('link', { name: 'Continue' })).toBeInTheDocument()
      expect(within(hero).getByRole('progressbar', { name: 'Level progress' })).toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Pick up where you left off' })).not.toBeInTheDocument()
      expect(screen.queryByRole('list', { name: 'Level ladder' })).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Learn' })).not.toBeInTheDocument()
      expect(screen.getByRole('region', { name: 'About you' })).toHaveClass('rounded-xl', 'border')
      expect(screen.getByRole('region', { name: 'Picked for you' })).toHaveClass('rounded-xl', 'border')
      expect(document.getElementById('about-you')).toBe(screen.getByRole('region', { name: 'About you' }))
    })

    it('shows the journey bar and XP to the next level', () => {
      renderLearn({ completedLessonIds: ['debit-vs-credit'], xp: 10, levelProgress: levelForXp(10) })
      expect(screen.getByText(/10 XP to Seedling/)).toBeInTheDocument()
      const bar = screen.getByRole('progressbar', { name: 'Level progress' })
      expect(bar).toHaveAttribute('aria-valuenow', '10')
      expect(bar).toHaveAttribute('aria-valuemax', '380')
      expect(bar).toHaveAttribute('aria-valuetext', '10 XP, 10 XP to Seedling')
    })

    it('lets a 5-digit XP total wrap instead of overflowing', () => {
      renderLearn({ xp: 12345, levelProgress: levelForXp(12345) })
      const xpText = screen.getByText(/12,345 XP/)
      expect(xpText).toHaveClass('[overflow-wrap:anywhere]')
      expect(screen.getByRole('region', { name: 'Your level' })).toContainElement(xpText)
    })

    it('uses a two-column grid from 50rem', () => {
      renderLearn()
      const grid = screen.getByRole('region', { name: 'About you' }).parentElement?.parentElement
      expect(grid).toHaveClass('min-[50rem]:grid-cols-2')
    })

    it('shows only the badges that exist, never a first-try badge', () => {
      renderLearn({ completedLessonIds: ['debit-vs-credit'] })
      const badges = within(screen.getByRole('region', { name: 'Badges' }))
      expect(badges.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
        'First lesson, earned',
        'Stage finished, not yet earned',
      ])
      expect(screen.queryByText(/first try/i)).not.toBeInTheDocument()
    })

    it('hides Picked for you without matching answers', () => {
      renderLearn()
      expect(screen.queryByRole('region', { name: 'Picked for you' })).not.toBeInTheDocument()
    })

    it('shows Trump lessons for has_children and the deductions lesson for student loans, max two', () => {
      renderLearn({ profile: { monthly_income_band: null, has_children: true, has_student_loans: null } })
      const picked = within(screen.getByRole('region', { name: 'Picked for you' }))
      expect(picked.getAllByRole('link')).toHaveLength(2)
      picked.getAllByRole('link').forEach((link) => expect(link).toHaveTextContent('Trump'))
    })

    it('shows the deductions lesson alone for student loans', () => {
      renderLearn({ profile: { monthly_income_band: null, has_children: null, has_student_loans: true } })
      const picked = within(screen.getByRole('region', { name: 'Picked for you' }))
      expect(picked.getAllByRole('link')).toHaveLength(1)
      expect(picked.getByRole('link')).toHaveTextContent('Deductions vs credits')
    })

    it('caps Picked for you at two when both answers apply', () => {
      renderLearn({ profile: { monthly_income_band: null, has_children: true, has_student_loans: true } })
      expect(within(screen.getByRole('region', { name: 'Picked for you' })).getAllByRole('link')).toHaveLength(2)
    })

    it('shows Start first lesson, Sprout and unearned badges for a new user', () => {
      renderLearn()
      const hero = within(screen.getByRole('region', { name: 'Your level' }))
      expect(hero.getByRole('heading', { name: 'Sprout' })).toBeInTheDocument()
      expect(hero.getByText(/^0 XP\. /)).toBeInTheDocument()
      const button = hero.getByRole('link', { name: 'Start first lesson' })
      expect(button).toHaveAttribute('href', `/dashboard/learn/${lessons[0].id}`)
      expect(button).toHaveClass('w-auto')
      expect(button).not.toHaveClass('w-full')
      expect(hero.getAllByText(', not yet earned', { selector: 'span' })).toHaveLength(2)
      expect(hero.queryByText(', earned', { selector: 'span' })).not.toBeInTheDocument()
    })

    it('resumes at the first incomplete lesson in content order', () => {
      renderLearn({ completedLessonIds: [lessons[0].id, lessons[2].id] })
      const resume = within(screen.getByRole('region', { name: 'Your level' }))
      expect(resume.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', `/dashboard/learn/${lessons[1].id}`)
      expect(resume.getByText(lessons[1].title)).toBeInTheDocument()
    })

    it('replaces the resume card with a calm completed state when every lesson is done', () => {
      const all = lessons.map((lesson) => lesson.id)
      renderLearn({ completedLessonIds: all, xp: 150, levelProgress: levelForXp(150) })
      const hero = within(screen.getByRole('region', { name: 'Your level' }))
      expect(hero.queryByRole('link', { name: /Continue|Start first lesson/ })).not.toBeInTheDocument()
      expect(hero.getByText('You have finished every lesson for now')).toBeInTheDocument()
      expect(hero.getByRole('heading', { name: 'Money tree' })).toBeInTheDocument()
      expect(hero.getByText(/65 XP to Grove/)).toBeInTheDocument()
    })

    it('shows the journey with every stage on the You tab and lets a row open its stage tab', async () => {
      const user = userEvent.setup()
      const router = renderLearn()
      const journey = within(screen.getByRole('region', { name: 'Your journey' }))
      expect(journey.getAllByRole('listitem')).toHaveLength(tracks.length)
      await user.click(journey.getByRole('link', { name: new RegExp(`^Stage 3: ${tracks[2].title}`) }))
      expect(router.state.location.search).toBe('?tab=paychecks-and-credit')
      expect(tab(/^Paychecks and credit/)).toHaveAttribute('aria-selected', 'true')
    })

    it('shows a retryable error without blocking the tabs and keeps lessons reachable', async () => {
      const user = userEvent.setup()
      const value = makeLearnValue({ status: 'error' })
      const router = createMemoryRouter([{ path: '/dashboard/learn', element: <DashboardLearn /> }], {
        initialEntries: ['/dashboard/learn'],
      })
      render(
        <LearnContext.Provider value={value}>
          <RouterProvider router={router} />
        </LearnContext.Provider>,
      )
      expect(screen.getAllByRole('alert')).toHaveLength(1)
      expect(screen.getByRole('alert')).toHaveTextContent('You can still read every lesson')
      expect(screen.getAllByRole('tab')).toHaveLength(tracks.length + 1)
      await user.click(screen.getByRole('button', { name: 'Try again' }))
      expect(value.reload).toHaveBeenCalled()
      await user.click(tab(/^Money foundations/))
      expect(within(screen.getByRole('tabpanel')).getAllByRole('link').length).toBeGreaterThan(0)
    })

    it('shows save errors and the about you prompts', () => {
      renderLearn({ saveError: 'Could not save your answers. Try again.' })
      expect(screen.getByRole('alert')).toHaveTextContent('Could not save your answers')
      expect(screen.getByText('Add your income to get the most out of Learn')).toBeInTheDocument()
    })

    it('fetches the numbers only once the You tab mounts', async () => {
      const user = userEvent.setup()
      renderLearn({}, '/dashboard/learn?tab=money-foundations')
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(client.fetchAccounts).not.toHaveBeenCalled()
      expect(client.fetchInsightTrends).not.toHaveBeenCalled()
      await user.click(tab(/^You/))
      await waitFor(() => expect(client.fetchAccounts).toHaveBeenCalledTimes(1))
      expect(client.fetchInsightTrends).toHaveBeenCalledTimes(1)
    })
  })

  describe('track tab', () => {
    it('shows the header, a small Continue button and compact completed rows', () => {
      renderLearn(
        { completedLessonIds: moneyLessons.slice(0, 2).map((lesson) => lesson.id) },
        '/dashboard/learn?tab=money-foundations',
      )
      const panel = within(screen.getByRole('tabpanel'))
      expect(panel.getByRole('heading', { name: 'Money foundations' })).toBeInTheDocument()
      expect(panel.getByText(/2 of 6 lessons completed, 20 of 80 XP earned/)).toBeInTheDocument()
      expect(panel.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '33')
      const button = panel.getByRole('link', { name: 'Continue' })
      expect(button).toHaveAttribute('href', `/dashboard/learn/${moneyLessons[2].id}`)
      expect(button).toHaveClass('min-h-11', 'w-auto')
      expect(button).not.toHaveClass('w-full')
      expect(panel.getAllByText(moneyLessons[2].title).length).toBeGreaterThanOrEqual(1)
      expect(panel.getAllByText(/quiz questions/)).toHaveLength(4)
      expect(panel.getAllByText(/^\d+ XP earned$/)).toHaveLength(2)
      expect(panel.getAllByText(/^Completed,$/)).toHaveLength(2)
      expect(panel.getAllByText('Up next')).toHaveLength(1)
    })

    it('keeps the related tag inside its track and has no leading group', () => {
      renderLearn(
        { profile: { monthly_income_band: null, has_children: true, has_student_loans: null } },
        '/dashboard/learn?tab=taxes-and-programs',
      )
      const panel = within(screen.getByRole('tabpanel'))
      expect(panel.getAllByText('Related to your answer')).toHaveLength(2)
      expect(screen.queryByRole('region', { name: 'Related to your answer' })).not.toBeInTheDocument()
      expect(panel.getAllByRole('link').filter((link) => (link.getAttribute('href') ?? '').includes('/learn/')).length).toBeGreaterThanOrEqual(4)
    })

    it('shows a calm finished note when the track is done', () => {
      renderLearn({ completedLessonIds: moneyLessons.map((lesson) => lesson.id) }, '/dashboard/learn?tab=money-foundations')
      expect(within(screen.getByRole('tabpanel')).getByText(/Stage finished/)).toBeInTheDocument()
      expect(screen.getByText(disclaimerFor(moneyLessons[0]))).toBeInTheDocument()
    })
  })
})
