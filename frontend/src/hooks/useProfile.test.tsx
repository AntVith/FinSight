import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ProfileResponse } from '../types'
import { useProfile } from './useProfile'

const getProfile = vi.fn()
const updateProfile = vi.fn()
let isDemoSession = false

vi.mock('../api/client', () => ({
  getProfile: () => getProfile(),
  updateProfile: (payload: unknown) => updateProfile(payload),
}))
vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => ({ isDemoSession }),
}))

const baseProfile: ProfileResponse = {
  first_name: 'Pat',
  last_name: 'Tester',
  email: 'pat@example.com',
  phone: null,
  age: 30,
  age_bracket: '25-34',
  age_consent_personalization: true,
  marketing_consent: false,
  employment_status: 'student',
  income_range: null,
  referral_source: null,
  financial_goals: [],
  profile_prompt_skip_count: 0,
  profile_completed: false,
  show_profile_prompt: false,
}

describe('useProfile', () => {
  beforeEach(() => {
    getProfile.mockReset()
    updateProfile.mockReset()
    isDemoSession = false
  })

  it('loads the profile', async () => {
    getProfile.mockResolvedValue(baseProfile)
    const { result } = renderHook(() => useProfile())
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.profile?.email).toBe('pat@example.com')
  })

  it('reports an error and recovers on reload', async () => {
    getProfile.mockRejectedValueOnce(new Error('boom'))
    const { result } = renderHook(() => useProfile())
    await waitFor(() => expect(result.current.status).toBe('error'))
    getProfile.mockResolvedValue(baseProfile)
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.status).toBe('ready'))
  })

  it('saves and replaces the profile with the server response', async () => {
    getProfile.mockResolvedValue(baseProfile)
    updateProfile.mockResolvedValue({ ...baseProfile, marketing_consent: true })
    const { result } = renderHook(() => useProfile())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    await act(() => result.current.save({ marketing_consent: true }, { marketing_consent: true }))
    expect(updateProfile).toHaveBeenCalledWith({ marketing_consent: true })
    expect(result.current.profile?.marketing_consent).toBe(true)
  })

  it('rolls back and rethrows when the save fails', async () => {
    getProfile.mockResolvedValue(baseProfile)
    updateProfile.mockRejectedValue(new Error('nope'))
    const { result } = renderHook(() => useProfile())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    await act(async () => {
      await expect(result.current.save({ marketing_consent: true }, { marketing_consent: true })).rejects.toThrow('nope')
    })
    expect(result.current.profile?.marketing_consent).toBe(false)
  })

  it('never writes for the demo session', async () => {
    isDemoSession = true
    getProfile.mockResolvedValue(baseProfile)
    const { result } = renderHook(() => useProfile())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.isReadOnly).toBe(true)
    await act(() => result.current.save({ marketing_consent: true }, { marketing_consent: true }))
    expect(updateProfile).not.toHaveBeenCalled()
    expect(result.current.profile?.marketing_consent).toBe(false)
  })

  it('keeps a landed save when an overlapping save fails', async () => {
    getProfile.mockResolvedValue(baseProfile)
    let rejectFirst: (reason: Error) => void = () => {}
    updateProfile
      .mockImplementationOnce(() => new Promise((_, reject) => { rejectFirst = reject }))
      .mockResolvedValueOnce({ ...baseProfile, age_consent_personalization: false })
    const { result } = renderHook(() => useProfile())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    let firstSave: Promise<void> = Promise.resolve()
    act(() => {
      firstSave = result.current.save({ marketing_consent: true }, { marketing_consent: true })
      firstSave.catch(() => {})
    })
    await act(() =>
      result.current.save({ age_consent_personalization: false }, { age_consent_personalization: false })
    )
    await act(async () => {
      rejectFirst(new Error('nope'))
      await expect(firstSave).rejects.toThrow('nope')
    })
    expect(result.current.profile?.marketing_consent).toBe(false)
    expect(result.current.profile?.age_consent_personalization).toBe(false)
  })
})
