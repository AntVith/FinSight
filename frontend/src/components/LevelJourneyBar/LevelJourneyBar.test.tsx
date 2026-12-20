import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../utils/learnLevels'
import { LevelJourneyBar } from './LevelJourneyBar'

describe('LevelJourneyBar', () => {
  it('exposes progress semantics at 50 XP', () => {
    render(<LevelJourneyBar xp={50} />)
    const bar = screen.getByRole('progressbar', { name: 'Level progress' })
    expect(bar).toHaveAttribute('aria-valuemin', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '380')
    expect(bar).toHaveAttribute('aria-valuenow', '50')
    expect(bar).toHaveAttribute('aria-valuetext', '50 XP, 10 XP to Sapling')
    // Stop 1 (Seedling) plus three quarters of the way to stop 2, over 7 gaps.
    expect(parseFloat(screen.getByTestId('journey-fill').style.width)).toBeCloseTo((1.75 / 7) * 100, 3)
  })

  it('is empty at 0 XP with Sprout current', () => {
    render(<LevelJourneyBar xp={0} />)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '0 XP, 20 XP to Seedling')
    expect(screen.getByTestId('journey-fill').style.width).toBe('0%')
    expect(screen.getByTestId('journey-stop-sprout')).toHaveAttribute('aria-current', 'step')
  })

  it('marks only the current stage with aria-current', () => {
    render(<LevelJourneyBar xp={50} />)
    expect(screen.getByTestId('journey-stop-seedling')).toHaveAttribute('aria-current', 'step')
    expect(screen.getByTestId('journey-stop-sprout')).not.toHaveAttribute('aria-current')
    expect(screen.getByTestId('journey-stop-sapling')).not.toHaveAttribute('aria-current')
  })

  it('is full at the last level with Forest current', () => {
    render(<LevelJourneyBar xp={380} />)
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '380')
    expect(bar).toHaveAttribute('aria-valuetext', '380 XP, top level reached')
    expect(screen.getByTestId('journey-fill').style.width).toBe('100%')
    expect(screen.getByTestId('journey-stop-forest')).toHaveAttribute('aria-current', 'step')
  })

  it('clamps the bar above 380 XP while keeping the real XP in the text', () => {
    render(<LevelJourneyBar xp={400} />)
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '380')
    expect(bar).toHaveAttribute('aria-valuetext', '400 XP, top level reached')
    expect(screen.getByTestId('journey-fill').style.width).toBe('100%')
  })

  it('keeps Money tree mid-bar at 150 XP', () => {
    render(<LevelJourneyBar xp={150} />)
    expect(screen.getByTestId('journey-stop-money_tree')).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '150 XP, 65 XP to Grove')
  })

  it('spaces stops equally so Sprout and Seedling never overlap', () => {
    render(<LevelJourneyBar xp={0} />)
    const lefts = LEVELS.map((level) => parseFloat(screen.getByTestId(`journey-stop-${level.id}`).style.left))
    lefts.slice(1).forEach((left, index) => expect(left - lefts[index]).toBeCloseTo(100 / 7, 3))
    expect(lefts[0]).toBe(0)
    expect(lefts[lefts.length - 1]).toBe(100)
  })

  it('shows only the current label below 48rem and every label from 48rem', () => {
    render(<LevelJourneyBar xp={50} />)
    const current = screen.getByTestId('journey-label-seedling')
    expect(current).toHaveClass('block')
    expect(current).not.toHaveClass('hidden')
    for (const id of ['sprout', 'sapling', 'young_tree', 'money_tree', 'grove', 'orchard', 'forest']) {
      const label = screen.getByTestId(`journey-label-${id}`)
      expect(label).toHaveClass('hidden')
      expect(label).toHaveClass('min-[48rem]:block')
    }
  })

  it('aligns first and last labels to the bar edges and hides labels from assistive tech', () => {
    render(<LevelJourneyBar xp={50} />)
    expect(screen.getByTestId('journey-label-sprout')).toHaveClass('left-[-8px]', 'text-left')
    expect(screen.getByTestId('journey-label-forest')).toHaveClass('right-[-8px]', 'text-right')
    expect(screen.getByTestId('journey-label-sprout').parentElement).toHaveAttribute('aria-hidden', 'true')
  })

  it('animates the fill only when motion is allowed', () => {
    render(<LevelJourneyBar xp={50} />)
    expect(screen.getByTestId('journey-fill').className).toContain('motion-safe:transition-[width]')
  })
})
