import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { lessons, tracks } from '../../content'
import { LearnJourney } from './LearnJourney'

const renderJourney = (completed: string[] = [], suggested?: Parameters<typeof LearnJourney>[0]['suggestedTrackIds']) =>
  render(
    <MemoryRouter>
      <LearnJourney completedLessonIds={completed} suggestedTrackIds={suggested} />
    </MemoryRouter>,
  )

describe('LearnJourney', () => {
  it('lists every stage in order, each linking to its tab, with nothing locked', () => {
    renderJourney()
    const rows = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(rows).toHaveLength(tracks.length)
    rows.forEach((row, index) => {
      expect(within(row).getByText(`Stage ${index + 1}: ${tracks[index].title}`)).toBeInTheDocument()
      expect(within(row).getByRole('link')).toHaveAttribute('href', `/dashboard/learn?tab=${tracks[index].id.replace(/_/g, '-')}`)
      expect(within(row).getByText('Not started')).toBeInTheDocument()
    })
    expect(screen.getByText(`${tracks.length} stages, in order. Open any stage whenever you like; nothing is locked.`)).toBeInTheDocument()
  })

  it('shows counts, XP and derived states', () => {
    const first = lessons.filter((lesson) => lesson.track === tracks[0].id)
    const second = lessons.filter((lesson) => lesson.track === tracks[1].id)
    renderJourney([...first.map((lesson) => lesson.id), second[0].id])
    const rows = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(within(rows[0]).getByText('Completed')).toBeInTheDocument()
    expect(within(rows[0]).getByText(`${first.length} of ${first.length} completed, ${first.reduce((sum, lesson) => sum + lesson.xp, 0)} XP`)).toBeInTheDocument()
    expect(within(rows[1]).getByText('In progress')).toBeInTheDocument()
    expect(within(rows[1]).getByText(new RegExp(`^1 of ${second.length} completed`))).toBeInTheDocument()
    expect(within(rows[2]).getByText('Not started')).toBeInTheDocument()
  })

  it('shows no suggested tag by default and only on the stages the caller names', () => {
    const { unmount } = renderJourney()
    expect(screen.queryByText('Suggested for you')).not.toBeInTheDocument()
    unmount()
    renderJourney([], [tracks[2].id])
    const tagged = screen.getAllByText('Suggested for you')
    expect(tagged).toHaveLength(1)
    expect(screen.getAllByRole('listitem')[2]).toContainElement(tagged[0])
  })
})
