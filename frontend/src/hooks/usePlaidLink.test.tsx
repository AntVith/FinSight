import { act, renderHook, waitFor } from '@testing-library/react'
import type { PlaidLinkOnSuccessMetadata } from 'react-plaid-link'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { exchangePublicToken, fetchLinkToken } from '../api/client'
import { usePlaidLinkHook } from './usePlaidLink'

const sdk = vi.hoisted(() => ({
  open: vi.fn(),
  ready: true,
  lastOptions: null as {
    token: string | null
    onSuccess: (publicToken: string, metadata: unknown) => void | Promise<void>
  } | null,
}))

// The real SDK would inject a third-party script; stub it.
vi.mock('react-plaid-link', () => ({
  usePlaidLink: (options: NonNullable<typeof sdk.lastOptions>) => {
    sdk.lastOptions = options
    return { open: sdk.open, ready: sdk.ready }
  },
}))

vi.mock('../api/client', () => ({
  fetchLinkToken: vi.fn(),
  exchangePublicToken: vi.fn(),
}))

const metadataFor = (name?: string): PlaidLinkOnSuccessMetadata =>
  ({
    institution: name === undefined ? null : { name, institution_id: 'ins-fake' },
  }) as unknown as PlaidLinkOnSuccessMetadata

const triggerSuccess = async (metadata: PlaidLinkOnSuccessMetadata) => {
  await act(async () => {
    await sdk.lastOptions?.onSuccess('public-fake', metadata)
  })
}

describe('usePlaidLinkHook', () => {
  beforeEach(() => {
    vi.mocked(fetchLinkToken).mockReset()
    vi.mocked(exchangePublicToken).mockReset()
    sdk.open.mockReset()
    sdk.ready = true
    sdk.lastOptions = null
  })

  it('skips the link-token fetch and ignores open when disabled', () => {
    const { result } = renderHook(() => usePlaidLinkHook(vi.fn(), { disabled: true }))

    result.current.open()

    expect(fetchLinkToken).not.toHaveBeenCalled()
    expect(sdk.open).not.toHaveBeenCalled()
    expect(result.current.isLoading).toBe(false)
  })

  it('fetches a link token, toggles loading, and opens the SDK when ready', async () => {
    vi.mocked(fetchLinkToken).mockResolvedValue({ link_token: 'link-fake' } as never)
    const { result } = renderHook(() => usePlaidLinkHook(vi.fn()))

    expect(result.current.isLoading).toBe(true)
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(sdk.lastOptions?.token).toBe('link-fake')
    expect(result.current.isReady).toBe(true)
    expect(result.current.error).toBeNull()

    act(() => result.current.open())
    expect(sdk.open).toHaveBeenCalledTimes(1)
  })

  it('reports a message when the link token fetch fails', async () => {
    vi.mocked(fetchLinkToken).mockRejectedValue(new Error('boom'))
    const { result } = renderHook(() => usePlaidLinkHook(vi.fn()))

    await waitFor(() =>
      expect(result.current.error).toBe('Failed to initialize Plaid Link. Please try again.')
    )
    expect(result.current.isLoading).toBe(false)
  })

  it('exchanges the public token with the institution name and calls onSuccess', async () => {
    vi.mocked(fetchLinkToken).mockResolvedValue({ link_token: 'link-fake' } as never)
    vi.mocked(exchangePublicToken).mockResolvedValue(undefined as never)
    const onSuccess = vi.fn()
    const { result } = renderHook(() => usePlaidLinkHook(onSuccess))
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await triggerSuccess(metadataFor('  Fake Bank  '))

    expect(exchangePublicToken).toHaveBeenCalledWith('public-fake', 'Fake Bank')
    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(result.current.error).toBeNull()
    expect(result.current.isLoading).toBe(false)
  })

  it.each([
    ['blank', '   '],
    ['missing', undefined],
  ])('falls back to a generic label when the institution is %s', async (_label, name) => {
    vi.mocked(fetchLinkToken).mockResolvedValue({ link_token: 'link-fake' } as never)
    vi.mocked(exchangePublicToken).mockResolvedValue(undefined as never)
    const { result } = renderHook(() => usePlaidLinkHook(vi.fn()))
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await triggerSuccess(metadataFor(name))

    expect(exchangePublicToken).toHaveBeenCalledWith('public-fake', 'Linked institution')
  })

  it('reports a message and skips onSuccess when the exchange fails', async () => {
    vi.mocked(fetchLinkToken).mockResolvedValue({ link_token: 'link-fake' } as never)
    vi.mocked(exchangePublicToken).mockRejectedValue(new Error('boom'))
    const onSuccess = vi.fn()
    const { result } = renderHook(() => usePlaidLinkHook(onSuccess))
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await triggerSuccess(metadataFor('Fake Bank'))

    expect(result.current.error).toBe('Failed to link account. Please try again.')
    expect(onSuccess).not.toHaveBeenCalled()
    expect(result.current.isLoading).toBe(false)
  })
})
