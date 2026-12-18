import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  fakeEntry,
  stubIntersectionObserver,
  stubMatchMedia,
} from '../../test/landingMotion'
import { RevealOnScroll } from './RevealOnScroll'

describe('RevealOnScroll', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders visible when IntersectionObserver is unavailable', () => {
    render(<RevealOnScroll>Hello</RevealOnScroll>)
    expect(screen.getByText('Hello')).toHaveAttribute('data-revealed', 'true')
    expect(screen.getByText('Hello')).toHaveClass('opacity-100')
  })

  it('stays hidden until the element intersects, then reveals once and disconnects', () => {
    stubMatchMedia()
    const observers = stubIntersectionObserver()
    render(<RevealOnScroll className="mt-2">Hello</RevealOnScroll>)
    const element = screen.getByText('Hello')
    expect(element).toHaveAttribute('data-revealed', 'false')
    expect(element).toHaveClass('opacity-0', 'mt-2')
    expect(observers).toHaveLength(1)
    expect(observers[0].observed).toEqual([element])

    act(() => {
      observers[0].callback(
        [fakeEntry(element, false)],
        {} as IntersectionObserver,
      )
    })
    expect(element).toHaveAttribute('data-revealed', 'false')

    act(() => {
      observers[0].callback([fakeEntry(element, true)], {} as IntersectionObserver)
    })
    expect(element).toHaveAttribute('data-revealed', 'true')
    expect(element).toHaveClass('opacity-100')
    expect(observers[0].disconnect).toHaveBeenCalled()
  })

  it('shows content immediately and skips transitions under reduced motion', () => {
    stubMatchMedia({ '(prefers-reduced-motion: reduce)': true })
    const observers = stubIntersectionObserver()
    render(<RevealOnScroll>Hello</RevealOnScroll>)
    const element = screen.getByText('Hello')
    expect(element).toHaveAttribute('data-revealed', 'true')
    expect(element).not.toHaveClass('transition-all')
    expect(observers).toHaveLength(0)
  })
})
