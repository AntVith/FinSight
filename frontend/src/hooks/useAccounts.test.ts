import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { makeAccount } from '../test/fixtures'
import { useAccounts } from './useAccounts'

const fetchAccounts = vi.fn()

vi.mock('../api/client', () => ({
  fetchAccounts: () => fetchAccounts(),
}))

describe('useAccounts', () => {
  beforeEach(() => {
    fetchAccounts.mockReset()
  })

  it('loads the accounts', async () => {
    fetchAccounts.mockResolvedValue([makeAccount({ name: 'Everyday' })])
    const { result } = renderHook(() => useAccounts())
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.accountsLedger[0].name).toBe('Everyday')
  })

  it('reports an error and recovers on reload', async () => {
    fetchAccounts.mockRejectedValueOnce(new Error('boom'))
    const { result } = renderHook(() => useAccounts())
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.accountsLedger).toEqual([])
    fetchAccounts.mockResolvedValue([makeAccount()])
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.accountsLedger).toHaveLength(1)
  })

  it('ignores a success that resolves after unmount', async () => {
    let resolveFetch: (accounts: unknown[]) => void = () => {}
    fetchAccounts.mockImplementation(() => new Promise((resolve) => { resolveFetch = resolve }))
    const { result, unmount } = renderHook(() => useAccounts())
    await waitFor(() => expect(fetchAccounts).toHaveBeenCalled())
    unmount()
    await act(async () => resolveFetch([makeAccount()]))
    expect(result.current.status).toBe('loading')
    expect(result.current.accountsLedger).toEqual([])
  })

  it('ignores a failure that rejects after unmount', async () => {
    let rejectFetch: (reason: Error) => void = () => {}
    fetchAccounts.mockImplementation(() => new Promise((_, reject) => { rejectFetch = reject }))
    const { result, unmount } = renderHook(() => useAccounts())
    await waitFor(() => expect(fetchAccounts).toHaveBeenCalled())
    unmount()
    await act(async () => rejectFetch(new Error('late')))
    expect(result.current.status).toBe('loading')
  })

  it('never fetches when unmounted before the first tick', () => {
    const { unmount } = renderHook(() => useAccounts())
    unmount()
    expect(fetchAccounts).not.toHaveBeenCalled()
  })
})
