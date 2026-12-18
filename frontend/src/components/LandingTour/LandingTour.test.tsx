import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { landingTourSteps } from '../../data/landingMock'
import { fakeEntry, stubIntersectionObserver, stubMatchMedia } from '../../test/landingMotion'
import { LandingTour } from './LandingTour'

const DESKTOP = '(min-width: 768px)'
const REDUCED = '(prefers-reduced-motion: reduce)'

describe('LandingTour', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('mobile tabs', () => {
    it('exposes tab semantics and swaps the panel on click with no network', () => {
      stubMatchMedia({ [DESKTOP]: false })
      const fetchSpy = vi.spyOn(globalThis, 'fetch')
      render(<LandingTour />)

      const tabs = screen.getAllByRole('tab')
      expect(tabs.map((tab) => tab.textContent)).toEqual(['Connect', 'Plan', 'Search', 'Grow', 'Understand'])
      expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
      expect(tabs[1]).toHaveAttribute('tabindex', '-1')
      expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Connect')
      expect(screen.getByRole('group', { name: /Connect preview/ })).toBeInTheDocument()
      expect(screen.getByText('Choose your bank')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('tab', { name: 'Plan' }))
      expect(screen.getByRole('tab', { name: 'Plan' })).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Plan')
      expect(screen.queryByText('Choose your bank')).toBeNull()
      expect(screen.getByText('Over by $12')).toBeInTheDocument()
      expect(screen.getByText('Set a monthly limit for any category and see how you are pacing.')).toBeInTheDocument()
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('moves between tabs with arrow keys, Home, and End', () => {
      stubMatchMedia({ [DESKTOP]: false })
      render(<LandingTour />)
      const first = screen.getByRole('tab', { name: 'Connect' })
      first.focus()
      fireEvent.keyDown(first, { key: 'ArrowRight' })
      expect(screen.getByRole('tab', { name: 'Plan' })).toHaveFocus()
      fireEvent.keyDown(screen.getByRole('tab', { name: 'Plan' }), { key: 'End' })
      expect(screen.getByRole('tab', { name: 'Understand' })).toHaveAttribute('aria-selected', 'true')
      fireEvent.keyDown(screen.getByRole('tab', { name: 'Understand' }), { key: 'ArrowRight' })
      expect(screen.getByRole('tab', { name: 'Connect' })).toHaveFocus()
      fireEvent.keyDown(screen.getByRole('tab', { name: 'Connect' }), { key: 'ArrowLeft' })
      expect(screen.getByRole('tab', { name: 'Understand' })).toHaveFocus()
      fireEvent.keyDown(screen.getByRole('tab', { name: 'Understand' }), { key: 'Home' })
      expect(screen.getByRole('tab', { name: 'Connect' })).toHaveAttribute('aria-selected', 'true')
    })
  })

  describe('desktop stage', () => {
    it('marks the active step with aria-current and jumps on click', () => {
      stubMatchMedia({ [DESKTOP]: true })
      const scrollIntoView = vi.fn()
      Element.prototype.scrollIntoView = scrollIntoView
      render(<LandingTour />)

      const list = screen.getByRole('list', { name: 'Tour steps' })
      const buttons = within(list).getAllByRole('button')
      expect(buttons).toHaveLength(5)
      expect(buttons[0]).toHaveAttribute('aria-current', 'step')
      expect(buttons[2]).not.toHaveAttribute('aria-current')

      fireEvent.click(buttons[2])
      expect(buttons[2]).toHaveAttribute('aria-current', 'step')
      expect(buttons[0]).not.toHaveAttribute('aria-current')
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' })
      expect(screen.getByRole('group', { name: /Search preview/ })).toBeInTheDocument()
      expect(screen.queryByRole('group', { name: /Connect preview/ })).toBeNull()
      expect(screen.getByText('Every transaction in one list, searchable.')).toBeInTheDocument()
    })

    it('follows scroll through the step sentinels and fills the progress bar', () => {
      stubMatchMedia({ [DESKTOP]: true })
      const observers = stubIntersectionObserver()
      const { container } = render(<LandingTour />)
      expect(observers).toHaveLength(1)
      expect(observers[0].observed).toHaveLength(5)

      act(() => {
        observers[0].callback([fakeEntry(observers[0].observed[3], true)], {} as IntersectionObserver)
      })
      expect(screen.getAllByRole('button')[3]).toHaveAttribute('aria-current', 'step')
      expect(screen.getByRole('group', { name: /Grow preview/ })).toBeInTheDocument()
      const filled = container.querySelectorAll('[data-filled="true"]')
      expect(filled).toHaveLength(4)
    })

    it('respects reduced motion with no transform or transition classes and instant scroll', () => {
      stubMatchMedia({ [DESKTOP]: true, [REDUCED]: true })
      const scrollIntoView = vi.fn()
      Element.prototype.scrollIntoView = scrollIntoView
      const { container } = render(<LandingTour />)
      expect(container.innerHTML).not.toMatch(/translate-y|scale-\[|transition-all/)
      fireEvent.click(screen.getAllByRole('button')[1])
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' })
      expect(screen.getByRole('group', { name: /Plan preview/ })).toBeInTheDocument()
    })
  })

  it('uses the shorter Search line and contains no banned copy', () => {
    stubMatchMedia({ [DESKTOP]: true })
    const { container } = render(<LandingTour />)
    const text = container.textContent ?? ''
    expect(landingTourSteps[2].description).toBe('Every transaction in one list, searchable.')
    expect(text).not.toContain('\u2014')
    expect(text).not.toMatch(/automatic|real[- ]time|all your accounts/i)
  })
})
