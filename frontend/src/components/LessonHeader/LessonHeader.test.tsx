import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { LEARN_DISCLAIMER, lessons, tracks } from '../../content'
import { LessonHeader } from './LessonHeader'

const renderHeader = (lessonIndex: number, completed = false) => {
  const lesson = lessons[lessonIndex]
  const headingRef = { current: null }
  render(
    <MemoryRouter>
      <LessonHeader lesson={lesson} completed={completed} headingRef={headingRef} />
    </MemoryRouter>,
  )
  return { lesson, headingRef }
}

describe('LessonHeader', () => {
  it('renders exactly one h1 equal to the lesson title and wires the ref', () => {
    const { lesson, headingRef } = renderHeader(0)
    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]).toHaveTextContent(lesson.title)
    expect(headingRef.current).toBe(headings[0])
  })

  it('links the track crumb to its tab for a lesson in every track', () => {
    for (const track of tracks) {
      const lesson = lessons.find((candidate) => candidate.track === track.id)
      if (!lesson) continue
      const index = lessons.indexOf(lesson)
      const view = render(
        <MemoryRouter>
          <LessonHeader lesson={lessons[index]} completed={false} headingRef={{ current: null }} />
        </MemoryRouter>,
      )
      const nav = view.container.querySelector('nav[aria-label="Breadcrumb"]') as HTMLElement
      const trackLink = nav.querySelector(`a[href="/dashboard/learn?tab=${track.id.replace(/_/g, '-')}"]`)
      expect(trackLink).toHaveTextContent(track.title)
      expect(nav.querySelector('a[href="/dashboard/learn"]')).toHaveTextContent('Learn')
      expect(nav.querySelector('[aria-current="page"]')).toHaveTextContent(lesson.title)
      view.unmount()
    }
  })

  it('shows track, XP and quiz count chips', () => {
    const { lesson } = renderHeader(0)
    expect(screen.getByText(`${lesson.xp} XP`)).toBeInTheDocument()
    expect(screen.getByText(`${lesson.quiz.length} quiz questions`)).toBeInTheDocument()
  })

  it('turns the XP chip into a completed chip', () => {
    const { lesson } = renderHeader(0, true)
    expect(screen.getByText(`Completed, ${lesson.xp} XP earned`)).toBeInTheDocument()
    expect(screen.queryByText(`${lesson.xp} XP`)).not.toBeInTheDocument()
  })

  it('shows one meta line with a UTC review date, a Sources anchor and the disclaimer note', () => {
    const { lesson } = renderHeader(0)
    const [year, month, day] = lesson.lastReviewed.split('-').map(Number)
    const monthName = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1]
    expect(
      screen.getByText(`Tax year ${lesson.taxYear} · Last reviewed ${monthName} ${day}, ${year} ·`, { exact: false }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: `Sources (${lesson.sources.length})` })).toHaveAttribute('href', '#sources')
    expect(screen.getByText(LEARN_DISCLAIMER)).toBeInTheDocument()
  })

  it('includes the progress steps', () => {
    renderHeader(0)
    expect(screen.getByRole('list', { name: 'Lesson progress' })).toBeInTheDocument()
  })

  it('gives the breadcrumb and Sources links a focus-visible ring and the note a border', () => {
    renderHeader(0)
    const links = [
      screen.getByRole('link', { name: 'Learn' }),
      screen.getByRole('link', { name: tracks.find((track) => track.id === lessons[0].track)?.title ?? '' }),
      screen.getByRole('link', { name: /Sources/ }),
    ]
    for (const link of links) {
      expect(link).toHaveClass('focus-visible:outline-3', 'dark:focus-visible:outline-cyan-300')
    }
    expect(screen.getByText(LEARN_DISCLAIMER)).toHaveClass('border', 'border-slate-500')
    expect(screen.getByText(/quiz questions?$/)).toHaveClass('border-slate-500', 'dark:border-gray-500')
  })
})
