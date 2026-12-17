import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useSyncRateLimit } from './useSyncRateLimit'

describe('useSyncRateLimit', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2025-03-04T12:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('allows syncing when nothing was recorded', () => {
    const { result } = renderHook(() => useSyncRateLimit())
    expect(result.current.canSync).toBe(true)
    expect(result.current.nextSyncTime).toBeNull()
    expect(result.current.timeUntilSync).toBe('')
  })

  it('blocks for an hour after recordSync and persists the timestamp', () => {
    const { result } = renderHook(() => useSyncRateLimit())
    act(() => result.current.recordSync())

    expect(localStorage.getItem('finsight_last_sync')).not.toBeNull()
    expect(result.current.canSync).toBe(false)
    expect(result.current.timeUntilSync).toBe('1h 0m')
    expect(result.current.nextSyncTime?.toISOString()).toBe('2025-03-04T13:00:00.000Z')
  })

  it('counts down in minutes and seconds, then re-enables', () => {
    const { result } = renderHook(() => useSyncRateLimit())
    act(() => result.current.recordSync())

    act(() => {
      vi.advanceTimersByTime(59 * 60 * 1000 + 30 * 1000)
    })
    expect(result.current.canSync).toBe(false)
    expect(result.current.timeUntilSync).toBe('0m 30s')

    act(() => {
      vi.advanceTimersByTime(31 * 1000)
    })
    expect(result.current.canSync).toBe(true)
  })

  it('restores the last sync from localStorage', () => {
    localStorage.setItem('finsight_last_sync', new Date().toISOString())
    const { result } = renderHook(() => useSyncRateLimit())
    expect(result.current.canSync).toBe(false)
  })
})
