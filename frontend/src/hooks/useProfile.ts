import { useCallback, useEffect, useState } from 'react'

import { getProfile, updateProfile } from '../api/client'
import { useAuthenticatedSession } from '../context/AuthContext'
import type { ProfileResponse, ProfileUpdateRequest } from '../types'

export type ProfileStatus = 'loading' | 'ready' | 'error'

export interface ProfileState {
  profile: ProfileResponse | null
  status: ProfileStatus
  /** True for the shared demo account, which may never write. */
  isReadOnly: boolean
  reload: () => void
  /**
   * Sends only `payload`. `optimisticPatch` is shown immediately and rolled back if the call fails;
   * the error is rethrown so the caller can show a message. No request is made for a read-only session.
   */
  save: (payload: ProfileUpdateRequest, optimisticPatch?: Partial<ProfileResponse>) => Promise<void>
}

/** Loads GET /api/profile and exposes a guarded PUT for the account tabs. */
export const useProfile = (): ProfileState => {
  const { isDemoSession } = useAuthenticatedSession()
  const [profile, setProfile] = useState<ProfileResponse | null>(null)
  const [status, setStatus] = useState<ProfileStatus>('loading')
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setStatus('loading')
      try {
        const loaded = await getProfile()
        if (cancelled) return
        setProfile(loaded)
        setStatus('ready')
      } catch {
        if (cancelled) return
        setProfile(null)
        setStatus('error')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [reloadToken])

  const isLoaded = profile !== null
  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  const save = useCallback(
    async (payload: ProfileUpdateRequest, optimisticPatch?: Partial<ProfileResponse>) => {
      if (isDemoSession || !isLoaded) return
      // Capture only the fields this change touches, so a failed save restores them
      // without clobbering a concurrent save that has already landed.
      let priorValues: Partial<ProfileResponse> = {}
      if (optimisticPatch) {
        setProfile((current) => {
          if (current === null) return current
          priorValues = Object.fromEntries(
            Object.keys(optimisticPatch).map((key) => [key, current[key as keyof ProfileResponse]])
          )
          return { ...current, ...optimisticPatch }
        })
      }
      try {
        const saved = await updateProfile(payload)
        setProfile((current) => (current === null ? saved : { ...current, ...saved }))
      } catch (error) {
        setProfile((current) => (current === null ? current : { ...current, ...priorValues }))
        throw error
      }
    },
    [isDemoSession, isLoaded]
  )

  return { profile, status, isReadOnly: isDemoSession, reload, save }
}
