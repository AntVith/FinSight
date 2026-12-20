import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import type { QuizQuestion } from '../../types'
import { levelForXp } from '../../utils/learnLevels'
import { LessonResults } from './LessonResults'

const questions: QuizQuestion[] = [
  { prompt: 'Pick A', options: ['A', 'B'], correctIndex: 0, explanation: 'A is right.' },
]

type ResultsProps = Parameters<typeof LessonResults>[0]

const renderResults = (overrides: Partial<ResultsProps> = {}) => {
  const props: ResultsProps = {
    questions,
    checkedSelections: [0],
    practice: false,
    lessonXp: 10,
    levelProgress: levelForXp(30),
    reachedLevelName: null,
    saveError: null,
    onRetrySave: vi.fn(),
    nextLesson: null,
    trackName: 'Money foundations',
    trackPath: '/dashboard/learn?tab=money-foundations',
    youPath: '/dashboard/learn?tab=you',
    onRetake: vi.fn(),
    focusToken: 1,
    renderChoices: () => null,
    ...overrides,
  }
  render(
    <MemoryRouter>
      <LessonResults {...props} />
    </MemoryRouter>,
  )
}

const barElement = () => screen.getByRole('img', { name: /Level progress/ })

describe('LessonResults level bar', () => {
  it('shows the hatched just-added segment inside the same level', () => {
    renderResults({ levelProgress: levelForXp(40), reachedLevelName: null })
    expect(screen.getByText(/20 of 40 XP/)).toBeInTheDocument()
    const segments = barElement().querySelectorAll('i')
    expect(segments).toHaveLength(2)
    expect(segments[0]).toHaveStyle({ width: '25%' })
    expect(segments[1]).toHaveStyle({ width: '25%' })
  })

  it('shows the carried-over XP as the just-added segment after a level-up', () => {
    renderResults({ levelProgress: levelForXp(65), reachedLevelName: 'Sapling' })
    expect(screen.getByText(/5 of 45 XP/)).toBeInTheDocument()
    const segments = barElement().querySelectorAll('i')
    expect(segments).toHaveLength(2)
    expect(segments[0]).toHaveStyle({ width: '0%' })
    expect(segments[1]).toHaveStyle({ width: '11%' })
  })

  it('says the level was just reached instead of 0 of N XP when XP lands on the threshold', () => {
    renderResults({ levelProgress: levelForXp(60), reachedLevelName: 'Sapling' })
    expect(screen.getByText(/just reached/, { selector: 'span' })).toBeInTheDocument()
    expect(screen.queryByText(/0 of 45 XP/)).not.toBeInTheDocument()
    expect(barElement()).toHaveAccessibleName(/Sapling just reached, 45 XP to Young tree/)
  })

  it('gives the retake, retry and continue controls a focus-visible ring', () => {
    renderResults({ levelProgress: levelForXp(30) })
    expect(screen.getByRole('button', { name: /Retake for practice/ })).toHaveClass('focus-visible:outline-3', 'dark:focus-visible:outline-cyan-300')
    expect(screen.getByRole('link', { name: 'Back to You' })).toHaveClass('focus-visible:outline-3', 'dark:focus-visible:outline-cyan-300')
  })

  it('gives Try again a focus-visible ring when the save failed', () => {
    renderResults({ saveError: 'We could not save that lesson.' })
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveClass('focus-visible:outline-3', 'dark:focus-visible:outline-cyan-300')
  })
})
