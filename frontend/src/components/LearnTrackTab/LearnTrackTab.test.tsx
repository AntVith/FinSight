import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { disclaimerFor, lessons, stageLabel, tracks } from '../../content'
import { LearnContext } from '../../context/LearnContext'
import type { LearnContextValue } from '../../context/LearnContext'
import { makeLearnValue } from '../../test/learn'
import { LearnTrackTab } from './LearnTrackTab'

const track = tracks[0]
const trackLessons = lessons.filter((lesson) => lesson.track === track.id)

const renderTab = (overrides: Partial<LearnContextValue> = {}) =>
  render(
    <MemoryRouter>
      <LearnContext.Provider value={makeLearnValue(overrides)}>
        <LearnTrackTab track={track} />
      </LearnContext.Provider>
    </MemoryRouter>,
  )

describe('LearnTrackTab', () => {
  it('shows the stage eyebrow, the learn line and the matching disclaimer', () => {
    renderTab()
    expect(screen.getByText(stageLabel(track.id))).toBeInTheDocument()
    expect(screen.getByText(track.learnLine, { exact: false })).toBeInTheDocument()
    expect(screen.getByText(disclaimerFor(trackLessons[0]))).toBeInTheDocument()
  })

  it('shows counts, progress at 67 and one Continue link in the header', () => {
    const doneIds = trackLessons.slice(0, 4).map((lesson) => lesson.id)
    renderTab({ completedLessonIds: doneIds })
    const earned = trackLessons.slice(0, 4).reduce((sum, lesson) => sum + lesson.xp, 0)
    const total = trackLessons.reduce((sum, lesson) => sum + lesson.xp, 0)
    expect(screen.getByText(`4 of 6 lessons completed, ${earned} of ${total} XP earned`)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: `${track.title} progress` })).toHaveAttribute('aria-valuenow', '67')
    const continues = screen.getAllByRole('link', { name: 'Continue' })
    expect(continues).toHaveLength(1)
    expect(continues[0]).toHaveAttribute('href', `/dashboard/learn/${trackLessons[4].id}`)
  })

  it('renders an ordered Lessons list with decorative nodes outside the links', () => {
    renderTab({ completedLessonIds: [trackLessons[0].id] })
    const list = screen.getByRole('list', { name: 'Lessons' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(trackLessons.length)
    items.forEach((item) => {
      const link = within(item).getByRole('link')
      const decorations = item.querySelectorAll('[aria-hidden="true"]')
      expect(decorations.length).toBeGreaterThanOrEqual(2)
      decorations.forEach((node) => {
        if (node.tagName === 'SPAN' && node.parentElement === item) expect(link.contains(node)).toBe(false)
      })
    })
    expect(items[0].querySelectorAll('[aria-hidden="true"]')[1]).toHaveTextContent('\u2713')
    expect(items[1].querySelectorAll('[aria-hidden="true"]')[1]).toHaveTextContent('2')
  })

  it('renders each row state: done, up next, not started, related', () => {
    renderTab({
      completedLessonIds: [trackLessons[0].id],
      profile: { monthly_income_band: null, has_children: null, has_student_loans: null },
    })
    const items = within(screen.getByRole('list', { name: 'Lessons' })).getAllByRole('listitem')
    expect(within(items[0]).getByText(`${trackLessons[0].xp} XP earned`)).toBeInTheDocument()
    expect(items[0]).toHaveTextContent('Completed')
    expect(within(items[1]).getByText('Up next')).toBeInTheDocument()
    expect(within(items[1]).getByRole('link')).toHaveClass('min-h-[44px]', 'border-brand-500')
    expect(within(items[2]).queryByText('Up next')).not.toBeInTheDocument()
    expect(within(items[2]).getByText(/quiz questions/)).toBeInTheDocument()
    expect(screen.getAllByText('Up next')).toHaveLength(1)
  })

  it('shows the finished note and no Continue when every lesson is done', () => {
    renderTab({ completedLessonIds: trackLessons.map((lesson) => lesson.id) })
    expect(screen.getByText(/Stage finished/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Continue' })).not.toBeInTheDocument()
    expect(screen.queryByText('Up next')).not.toBeInTheDocument()
  })

  it('shows a loading status instead of progress while loading', () => {
    renderTab({ status: 'loading' })
    expect(screen.getByRole('status')).toHaveTextContent('Loading your progress…')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByText('Up next')).not.toBeInTheDocument()
  })
})
