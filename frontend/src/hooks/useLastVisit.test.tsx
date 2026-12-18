import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AuthenticatedUserSnippet } from '../types'
import { useLastVisit } from './useLastVisit'

const sessionState = vi.hoisted(() => ({
  authenticatedUser: null as AuthenticatedUserSnippet | null,
}))

vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => sessionState,
}))

const KEY = 'finsight.visit.7'
const MINUTE = 60 * 1000

describe('useLastVisit', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-18T12:00:00Z'))
    window.localStorage.clear()
    sessionState.authenticatedUser = { id: 7, email: 'fake@example.com' }
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('returns null on a first visit and stores only timestamps', () => {
    const { result } = renderHook(() => useLastVisit())
    expect(result.current).toBeNull()
    const stored = window.localStorage.getItem(KEY) ?? ''
    expect(JSON.parse(stored)).toEqual({ baseline: null, lastSeenAt: '2026-12-18T12:00:00.000Z' })
    expect(stored).not.toContain('fake@example.com')
  })

  it('promotes lastSeenAt to the baseline after more than 30 minutes idle', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ baseline: null, lastSeenAt: '2026-12-11T20:00:00.000Z' }))
    const { result } = renderHook(() => useLastVisit())
    expect(result.current?.toISOString()).toBe('2026-12-11T20:00:00.000Z')
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? '')).toEqual({
      baseline: '2026-12-11T20:00:00.000Z',
      lastSeenAt: '2026-12-18T12:00:00.000Z',
    })
  })

  it('keeps the baseline when the gap is 30 minutes or less', () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify({
        baseline: '2026-12-11T20:00:00.000Z',
        lastSeenAt: new Date(Date.now() - 30 * MINUTE).toISOString(),
      })
    )
    const { result } = renderHook(() => useLastVisit())
    expect(result.current?.toISOString()).toBe('2026-12-11T20:00:00.000Z')
  })

  it('keeps a null baseline on a quick reload after a first visit', () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ baseline: null, lastSeenAt: new Date(Date.now() - 5 * MINUTE).toISOString() })
    )
    const { result } = renderHook(() => useLastVisit())
    expect(result.current).toBeNull()
  })

  it('returns a stable baseline across re-renders after the stamp updates', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ baseline: null, lastSeenAt: '2026-12-11T20:00:00.000Z' }))
    const { result, rerender } = renderHook(() => useLastVisit())
    const firstBaseline = result.current
    vi.advanceTimersByTime(10 * MINUTE)
    rerender()
    expect(result.current).toBe(firstBaseline)
    expect(result.current?.toISOString()).toBe('2026-12-11T20:00:00.000Z')
  })

  it('treats corrupt stored values as a first visit and overwrites them', () => {
    for (const corrupt of ['not json', '"text"', 'null', '{"lastSeenAt":"garbage"}', '{"baseline":1}']) {
      window.localStorage.setItem(KEY, corrupt)
      const { result } = renderHook(() => useLastVisit())
      expect(result.current).toBeNull()
      expect(JSON.parse(window.localStorage.getItem(KEY) ?? '').lastSeenAt).toBe('2026-12-18T12:00:00.000Z')
    }
  })

  it('ignores an invalid stored baseline but still uses a valid lastSeenAt', () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ baseline: 'garbage', lastSeenAt: new Date(Date.now() - MINUTE).toISOString() })
    )
    const { result } = renderHook(() => useLastVisit())
    expect(result.current).toBeNull()
  })

  it('does not crash and returns null when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { result } = renderHook(() => useLastVisit())
    expect(result.current).toBeNull()
  })

  it('returns null and writes nothing with no signed-in user', () => {
    sessionState.authenticatedUser = null
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')
    const { result } = renderHook(() => useLastVisit())
    expect(result.current).toBeNull()
    expect(setItemSpy).not.toHaveBeenCalled()
  })

  it('keys the stamp per user', () => {
    window.localStorage.setItem(
      'finsight.visit.8',
      JSON.stringify({ baseline: null, lastSeenAt: '2026-12-01T00:00:00.000Z' })
    )
    const { result } = renderHook(() => useLastVisit())
    expect(result.current).toBeNull()
    expect(window.localStorage.getItem('finsight.visit.8')).toContain('2026-12-01')
  })

  it('stamps lastSeenAt when the tab is hidden without moving the in-session baseline', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ baseline: '2026-12-11T20:00:00.000Z', lastSeenAt: '2026-12-18T11:50:00.000Z' }))
    const { result } = renderHook(() => useLastVisit())
    const baseline = result.current
    vi.advanceTimersByTime(5 * 60 * MINUTE)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? '')).toEqual({
      baseline: '2026-12-11T20:00:00.000Z',
      lastSeenAt: '2026-12-18T17:00:00.000Z',
    })
    expect(result.current).toBe(baseline)
  })

  it('stamps lastSeenAt on pagehide and ignores a visible change', () => {
    renderHook(() => useLastVisit())
    vi.advanceTimersByTime(10 * MINUTE)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? '').lastSeenAt).toBe('2026-12-18T12:00:00.000Z')
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? '').lastSeenAt).toBe('2026-12-18T12:10:00.000Z')
  })

  it('stops listening after unmount', () => {
    const { unmount } = renderHook(() => useLastVisit())
    unmount()
    vi.advanceTimersByTime(10 * MINUTE)
    window.dispatchEvent(new Event('pagehide'))
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? '').lastSeenAt).toBe('2026-12-18T12:00:00.000Z')
  })
})
