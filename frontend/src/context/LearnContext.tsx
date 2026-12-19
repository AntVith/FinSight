/* eslint-disable react-refresh/only-export-components -- shared learn context + hook exports */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import {
  clearLearnProfile,
  completeLearnLesson,
  fetchLearnProgress,
  resetLearnProgress,
  saveLearnProfile,
} from '../api/client'
import type { LearnProfile, LearnProfilePatch } from '../types'
import { deriveXp, levelForXp } from '../utils/learnLevels'
import type { LevelProgress } from '../utils/learnLevels'

export type LearnStatus = 'loading' | 'ready' | 'error'

export interface LearnContextValue {
  status: LearnStatus
  completedLessonIds: string[]
  profile: LearnProfile
  xp: number
  levelProgress: LevelProgress
  /** Set when the last save failed; reading lessons is never blocked by it. */
  saveError: string | null
  completeLesson: (lessonId: string) => Promise<void>
  resetProgress: () => Promise<void>
  updateProfile: (patch: LearnProfilePatch) => Promise<void>
  clearProfile: () => Promise<void>
  reload: () => void
}

const EMPTY_PROFILE: LearnProfile = {
  monthly_income_band: null,
  has_children: null,
  has_student_loans: null,
}

export const LearnContext = createContext<LearnContextValue | null>(null)

interface Props {
  children: ReactNode
}

export const LearnProvider = ({ children }: Props) => {
  const [status, setStatus] = useState<LearnStatus>('loading')
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([])
  const [profile, setProfile] = useState<LearnProfile>(EMPTY_PROFILE)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const handle = window.setTimeout(() => {
      void (async () => {
        setStatus('loading')
        try {
          const loaded = await fetchLearnProgress()
          if (cancelled) return
          setCompletedLessonIds(loaded.completed.map((completion) => completion.lesson_id))
          setProfile(loaded.profile)
          setStatus('ready')
        } catch {
          if (cancelled) return
          setStatus('error')
        }
      })()
    }, 0)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [reloadToken])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  const completeLesson = useCallback(
    async (lessonId: string) => {
      if (completedLessonIds.includes(lessonId)) return
      setSaveError(null)
      setCompletedLessonIds((previous) => (previous.includes(lessonId) ? previous : [...previous, lessonId]))
      try {
        await completeLearnLesson(lessonId)
      } catch {
        setCompletedLessonIds((previous) => previous.filter((id) => id !== lessonId))
        setSaveError('Could not save your progress. You can keep reading and try again.')
      }
    },
    [completedLessonIds],
  )

  const resetProgress = useCallback(async () => {
    setSaveError(null)
    try {
      await resetLearnProgress()
      setCompletedLessonIds([])
    } catch {
      setSaveError('Could not reset your progress. Try again.')
    }
  }, [])

  const updateProfile = useCallback(async (patch: LearnProfilePatch) => {
    setSaveError(null)
    try {
      setProfile(await saveLearnProfile(patch))
    } catch {
      setSaveError('Could not save your answers. Try again.')
    }
  }, [])

  const clearProfile = useCallback(async () => {
    setSaveError(null)
    try {
      await clearLearnProfile()
      setProfile(EMPTY_PROFILE)
    } catch {
      setSaveError('Could not remove your answers. Try again.')
    }
  }, [])

  const xp = useMemo(() => deriveXp(completedLessonIds), [completedLessonIds])
  const levelProgress = useMemo(() => levelForXp(xp), [xp])

  const value = useMemo<LearnContextValue>(
    () => ({
      status,
      completedLessonIds,
      profile,
      xp,
      levelProgress,
      saveError,
      completeLesson,
      resetProgress,
      updateProfile,
      clearProfile,
      reload,
    }),
    [status, completedLessonIds, profile, xp, levelProgress, saveError, completeLesson, resetProgress, updateProfile, clearProfile, reload],
  )

  return <LearnContext.Provider value={value}>{children}</LearnContext.Provider>
}

export const useLearn = (): LearnContextValue => {
  const value = useContext(LearnContext)
  if (!value) {
    throw new Error('LearnProvider must wrap any component that calls useLearn')
  }
  return value
}
