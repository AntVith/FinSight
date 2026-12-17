import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  clearAuthStorage,
  getStoredAccessToken,
  getStoredRefreshToken,
  persistAuthSession,
  readStoredUserSnapshot,
  updateStoredTokensOnly,
} from './tokenStore'

const SNAPSHOT_KEY = 'finsight_user_snapshot'
const fakeUser = { id: 7, email: 'user@example.test' }

describe('tokenStore', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
  })

  it('persists and reads the session from sessionStorage only', () => {
    const localSetItem = vi.spyOn(Storage.prototype, 'setItem')
    persistAuthSession('access-fake', 'refresh-fake', fakeUser)

    expect(getStoredAccessToken()).toBe('access-fake')
    expect(getStoredRefreshToken()).toBe('refresh-fake')
    expect(readStoredUserSnapshot()).toEqual(fakeUser)
    expect(localStorage.length).toBe(0)
    localSetItem.mockRestore()
  })

  it('returns null when nothing is stored', () => {
    expect(getStoredAccessToken()).toBeNull()
    expect(getStoredRefreshToken()).toBeNull()
    expect(readStoredUserSnapshot()).toBeNull()
  })

  it('updates tokens without touching the user snapshot', () => {
    persistAuthSession('access-fake', 'refresh-fake', fakeUser)
    updateStoredTokensOnly('access-fake-2', 'refresh-fake-2')

    expect(getStoredAccessToken()).toBe('access-fake-2')
    expect(getStoredRefreshToken()).toBe('refresh-fake-2')
    expect(readStoredUserSnapshot()).toEqual(fakeUser)
    expect(localStorage.length).toBe(0)
  })

  it('clears all auth keys', () => {
    persistAuthSession('access-fake', 'refresh-fake', fakeUser)
    clearAuthStorage()

    expect(getStoredAccessToken()).toBeNull()
    expect(getStoredRefreshToken()).toBeNull()
    expect(readStoredUserSnapshot()).toBeNull()
  })

  it.each([
    ['malformed JSON', '{not json'],
    ['a non-object value', '42'],
    ['null', 'null'],
    ['a missing id', JSON.stringify({ email: 'user@example.test' })],
    ['a missing email', JSON.stringify({ id: 1 })],
    ['a string id', JSON.stringify({ id: '1', email: 'user@example.test' })],
    ['a numeric email', JSON.stringify({ id: 1, email: 5 })],
  ])('returns null for %s', (_label, raw) => {
    sessionStorage.setItem(SNAPSHOT_KEY, raw)
    expect(readStoredUserSnapshot()).toBeNull()
  })
})
