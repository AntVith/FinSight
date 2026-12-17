import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RotatingStatusMarquee } from './RotatingStatusMarquee'

describe('RotatingStatusMarquee', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders nothing for an empty phrase list', () => {
    const { container } = render(<RotatingStatusMarquee phrases={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('does not rotate a single phrase', () => {
    render(<RotatingStatusMarquee phrases={['only']} />)
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(screen.getAllByText('only').length).toBeGreaterThan(0)
  })

  it('rotates through phrases and wraps around', () => {
    const phrases = ['alpha', 'beta']
    render(<RotatingStatusMarquee phrases={phrases} rotationIntervalMs={1000} className="extra" />)
    const visible = () =>
      screen.getAllByText(/alpha|beta/).filter((node) => node.className.includes('opacity-100'))[0]?.textContent

    expect(visible()).toBe('alpha')
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(visible()).toBe('beta')
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(visible()).toBe('alpha')
    expect(screen.getByRole('status')).toHaveClass('extra')
  })

  it('restarts from the first phrase when the phrase set changes', () => {
    const first = ['alpha', 'beta']
    const second = ['gamma', 'delta']
    const { rerender } = render(<RotatingStatusMarquee phrases={first} rotationIntervalMs={1000} />)
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    rerender(<RotatingStatusMarquee phrases={second} rotationIntervalMs={1000} />)
    const active = screen.getAllByText(/gamma|delta/).find((node) => node.className.includes('opacity-100'))
    expect(active?.textContent).toBe('gamma')
  })
})
