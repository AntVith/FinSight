import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { server } from '../test/server'
import { useBudgetSummary } from './useBudgetSummary'

const API = 'http://api.test'
const summary = { month: '2026-12', unbudgeted_spent: 0, budgets: [] }

describe('useBudgetSummary', () => {
  it('loads, then reports ready with the summary', async () => {
    server.use(http.get(`${API}/api/budgets`, () => HttpResponse.json(summary)))
    const { result } = renderHook(() => useBudgetSummary(null))
    expect(result.current).toMatchObject({ status: 'loading', summary: null })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.summary).toEqual(summary)
  })

  it('clears the stale summary while a refetch is in flight', async () => {
    server.use(http.get(`${API}/api/budgets`, () => HttpResponse.json(summary)))
    const { result, rerender } = renderHook(({ key }) => useBudgetSummary(key), { initialProps: { key: 1 as number | null } })
    await waitFor(() => expect(result.current.status).toBe('ready'))

    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.get(`${API}/api/budgets`, async () => {
        await gate
        return HttpResponse.json(summary)
      })
    )
    rerender({ key: 2 })
    await waitFor(() => expect(result.current.status).toBe('loading'))
    expect(result.current.summary).toBeNull()
    release()
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.summary).toEqual(summary)
  })

  it('reports an error with a null summary, and recovers on reload', async () => {
    server.use(http.get(`${API}/api/budgets`, () => HttpResponse.json({ error: 'x' }, { status: 500 })))
    const { result } = renderHook(() => useBudgetSummary(null))
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.summary).toBeNull()
    server.use(http.get(`${API}/api/budgets`, () => HttpResponse.json(summary)))
    result.current.reload()
    await waitFor(() => expect(result.current.status).toBe('ready'))
  })
})
