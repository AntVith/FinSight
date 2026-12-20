import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LevelJourneyBar } from './LevelJourneyBar'

describe('LevelJourneyBar', () => {
  it('exposes progress semantics at 50 XP', () => {
    render(<LevelJourneyBar xp={50} />)
    const bar = screen.getByRole('progressbar', { name: 'Level progress' })
    expect(bar).toHaveAttribute('aria-valuemin', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '135')
    expect(bar).toHaveAttribute('aria-valuenow', '50')
    expect(bar).toHaveAttribute('aria-valuetext', '50 XP, 10 XP to Sapling')
    expect(parseFloat(screen.getByTestId('journey-fill').style.width)).toBeCloseTo((50 / 135) * 100, 3)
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

  it('is full at 135 XP', () => {
    render(<LevelJourneyBar xp={135} />)
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '135')
    expect(bar).toHaveAttribute('aria-valuetext', '135 XP, top level reached')
    expect(screen.getByTestId('journey-fill').style.width).toBe('100%')
    expect(screen.getByTestId('journey-stop-money_tree')).toHaveAttribute('aria-current', 'step')
  })

  it('clamps the bar above 135 XP while keeping the real XP in the text', () => {
    render(<LevelJourneyBar xp={150} />)
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '135')
    expect(bar).toHaveAttribute('aria-valuetext', '150 XP, top level reached')
    expect(screen.getByTestId('journey-fill').style.width).toBe('100%')
  })

  it('shows only the current label below 48rem and all five from 48rem', () => {
    render(<LevelJourneyBar xp={50} />)
    const current = screen.getByTestId('journey-label-seedling')
    expect(current).toHaveClass('block')
    expect(current).not.toHaveClass('hidden')
    for (const id of ['sprout', 'sapling', 'young_tree', 'money_tree']) {
      const label = screen.getByTestId(`journey-label-${id}`)
      expect(label).toHaveClass('hidden')
      expect(label).toHaveClass('min-[48rem]:block')
    }
  })

  it('aligns first and last labels to the bar edges and hides labels from assistive tech', () => {
    render(<LevelJourneyBar xp={50} />)
    expect(screen.getByTestId('journey-label-sprout')).toHaveClass('left-[-8px]', 'text-left')
    expect(screen.getByTestId('journey-label-money_tree')).toHaveClass('right-[-8px]', 'text-right')
    expect(screen.getByTestId('journey-label-sprout').parentElement).toHaveAttribute('aria-hidden', 'true')
  })

  it('animates the fill only when motion is allowed', () => {
    render(<LevelJourneyBar xp={50} />)
    expect(screen.getByTestId('journey-fill').className).toContain('motion-safe:transition-[width]')
  })
})
