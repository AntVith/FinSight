import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { server } from '../test/server'
import { LearnProvider, useLearn } from './LearnContext'

const API = 'http://api.test'
const emptyProfile = { monthly_income_band: null, has_children: null, has_student_loans: null }
const progress = {
  completed: [{ lesson_id: 'lesson-a', completed_at: '2026-12-01T00:00:00Z' }],
  profile: { ...emptyProfile, has_children: true },
}

const wrapper = ({ children }: { children: ReactNode }) => <LearnProvider>{children}</LearnProvider>

const loadReady = async () => {
  server.use(http.get(`${API}/api/learn/progress`, () => HttpResponse.json(progress)))
  const hook = renderHook(() => useLearn(), { wrapper })
  await waitFor(() => expect(hook.result.current.status).toBe('ready'))
  return hook
}

describe('LearnContext', () => {
  it('loads progress and profile after a loading state', async () => {
    server.use(http.get(`${API}/api/learn/progress`, () => HttpResponse.json(progress)))
    const { result } = renderHook(() => useLearn(), { wrapper })
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.completedLessonIds).toEqual(['lesson-a'])
    expect(result.current.profile.has_children).toBe(true)
    expect(result.current.xp).toBeGreaterThanOrEqual(0)
    expect(result.current.levelProgress.level.id).toBe('sprout')
  })

  it('reports error when the load fails', async () => {
    server.use(http.get(`${API}/api/learn/progress`, () => new HttpResponse(null, { status: 500 })))
    const { result } = renderHook(() => useLearn(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.completedLessonIds).toEqual([])
  })

  it('completes a lesson optimistically and keeps it on success', async () => {
    const { result } = await loadReady()
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.put(`${API}/api/learn/progress/lesson-b`, async () => {
        await gate
        return HttpResponse.json({ lesson_id: 'lesson-b', completed_at: '2026-12-02T00:00:00Z' })
      }),
    )
    let pending: Promise<void> = Promise.resolve()
    act(() => {
      pending = result.current.completeLesson('lesson-b')
    })
    expect(result.current.completedLessonIds).toContain('lesson-b')
    release()
    await act(async () => pending)
    expect(result.current.completedLessonIds).toContain('lesson-b')
    expect(result.current.saveError).toBeNull()
  })

  it('rolls back and sets an error when the save fails', async () => {
    const { result } = await loadReady()
    server.use(http.put(`${API}/api/learn/progress/lesson-b`, () => new HttpResponse(null, { status: 500 })))
    await act(async () => result.current.completeLesson('lesson-b'))
    expect(result.current.completedLessonIds).toEqual(['lesson-a'])
    expect(result.current.saveError).toMatch(/keep reading/i)
    expect(result.current.status).toBe('ready')
  })

  it('does not call the API again for an already completed lesson', async () => {
    const { result } = await loadReady()
    let calls = 0
    server.use(
      http.put(`${API}/api/learn/progress/lesson-a`, () => {
        calls += 1
        return HttpResponse.json({ lesson_id: 'lesson-a', completed_at: '2026-12-02T00:00:00Z' })
      }),
    )
    await act(async () => result.current.completeLesson('lesson-a'))
    expect(calls).toBe(0)
    expect(result.current.completedLessonIds).toEqual(['lesson-a'])
  })

  it('saves a partial profile and uses the server response', async () => {
    const { result } = await loadReady()
    let sent: unknown = null
    server.use(
      http.put(`${API}/api/learn/profile`, async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ ...progress.profile, monthly_income_band: '4k_6k' })
      }),
    )
    await act(async () => result.current.updateProfile({ monthly_income_band: '4k_6k' }))
    expect(sent).toEqual({ monthly_income_band: '4k_6k' })
    expect(result.current.profile).toEqual({ monthly_income_band: '4k_6k', has_children: true, has_student_loans: null })
  })

  it('keeps the profile and sets an error when saving fails', async () => {
    const { result } = await loadReady()
    server.use(http.put(`${API}/api/learn/profile`, () => new HttpResponse(null, { status: 400 })))
    await act(async () => result.current.updateProfile({ has_children: false }))
    expect(result.current.profile.has_children).toBe(true)
    expect(result.current.saveError).not.toBeNull()
  })

  it('clears the profile and resets progress', async () => {
    const { result } = await loadReady()
    server.use(
      http.delete(`${API}/api/learn/profile`, () => new HttpResponse(null, { status: 204 })),
      http.delete(`${API}/api/learn/progress`, () => new HttpResponse(null, { status: 204 })),
    )
    await act(async () => result.current.clearProfile())
    expect(result.current.profile).toEqual(emptyProfile)
    await act(async () => result.current.resetProgress())
    expect(result.current.completedLessonIds).toEqual([])
  })

  it('keeps data and sets an error when clear or reset fails', async () => {
    const { result } = await loadReady()
    server.use(
      http.delete(`${API}/api/learn/profile`, () => new HttpResponse(null, { status: 500 })),
      http.delete(`${API}/api/learn/progress`, () => new HttpResponse(null, { status: 500 })),
    )
    await act(async () => result.current.clearProfile())
    expect(result.current.profile.has_children).toBe(true)
    expect(result.current.saveError).not.toBeNull()
    await act(async () => result.current.resetProgress())
    expect(result.current.completedLessonIds).toEqual(['lesson-a'])
  })

  it('throws when used outside the provider', () => {
    expect(() => renderHook(() => useLearn())).toThrow(/LearnProvider/)
  })
})
