import { useEffect, useState } from 'react'

import { useAuthenticatedSession } from '../context/AuthContext'

const IDLE_GAP_MS = 30 * 60 * 1000

interface StoredVisit {
  baseline: string | null
  lastSeenAt: string
}

interface VisitSession {
  userId: number
  baseline: Date | null
}

const storageKeyFor = (userId: number): string => `finsight.visit.${userId}`

const parseTimestamp = (value: unknown): Date | null => {
  if (typeof value !== 'string') return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const readStoredVisit = (key: string): { baseline: Date | null; lastSeenAt: Date } | null => {
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const record = parsed as Record<string, unknown>
    const lastSeenAt = parseTimestamp(record.lastSeenAt)
    if (lastSeenAt === null) return null
    return { baseline: parseTimestamp(record.baseline), lastSeenAt }
  } catch {
    return null
  }
}

const writeStoredVisit = (key: string, visit: StoredVisit): void => {
  try {
    window.localStorage.setItem(key, JSON.stringify(visit))
  } catch {
    // Storage can be blocked or full; the check-in then simply treats every load as a first visit.
  }
}

/**
 * Applies the 30 minute idle rule: a gap longer than that makes the previous lastSeenAt the new
 * baseline, otherwise the stored baseline is kept. Idempotent, so a repeated call within the same
 * moment returns the same baseline.
 */
const recordVisit = (userId: number, now: Date): Date | null => {
  const key = storageKeyFor(userId)
  const stored = readStoredVisit(key)
  let baseline: Date | null = null
  if (stored !== null) {
    const idleMs = now.getTime() - stored.lastSeenAt.getTime()
    baseline = idleMs > IDLE_GAP_MS ? stored.lastSeenAt : stored.baseline
  }
  writeStoredVisit(key, {
    baseline: baseline === null ? null : baseline.toISOString(),
    lastSeenAt: now.toISOString(),
  })
  return baseline
}

/**
 * Returns the start of the user's previous visit (null on a first visit), fixed for the whole
 * session even though the visit stamp is refreshed. Only timestamps are stored, keyed by user id.
 * The stamp is also refreshed when the tab is hidden or closed, so a tab left open for hours does
 * not make the next load look like a visit that never ended. Meant for routes behind sign-in, where
 * the user is fixed for the lifetime of the component.
 */
export const useLastVisit = (): Date | null => {
  const { authenticatedUser } = useAuthenticatedSession()
  const userId = authenticatedUser?.id ?? null
  const [session] = useState<VisitSession | null>(() =>
    userId !== null && typeof window !== 'undefined'
      ? { userId, baseline: recordVisit(userId, new Date()) }
      : null
  )

  useEffect(() => {
    if (userId === null || session?.userId !== userId) return
    const baseline = session.baseline
    const stampLastSeen = () => {
      writeStoredVisit(storageKeyFor(userId), {
        baseline: baseline === null ? null : baseline.toISOString(),
        lastSeenAt: new Date().toISOString(),
      })
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') stampLastSeen()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pagehide', stampLastSeen)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', stampLastSeen)
    }
  }, [userId, session])

  return userId !== null && session?.userId === userId ? session.baseline : null
}
