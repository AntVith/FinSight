import { describe, expect, it } from 'vitest'

import { sanitizePostAuthReturnPath } from './sanitizeReturnPath'

describe('sanitizePostAuthReturnPath', () => {
  it.each([null, undefined, ''])('defaults to the dashboard for %s', (candidate) => {
    expect(sanitizePostAuthReturnPath(candidate)).toBe('/dashboard')
  })

  it('keeps same-app relative paths', () => {
    expect(sanitizePostAuthReturnPath('/dashboard/accounts?x=1')).toBe('/dashboard/accounts?x=1')
  })

  it('decodes encoded paths', () => {
    expect(sanitizePostAuthReturnPath(encodeURIComponent('/connect'))).toBe('/connect')
  })

  it.each([
    ['malformed encoding', '%E0%A4%A'],
    ['no leading slash', 'dashboard'],
    ['protocol-relative url', '//evil.example.test'],
    ['absolute url', '/redirect?to=https://evil.example.test'],
    ['backslash trick', '/\\evil.example.test'],
  ])('rejects %s', (_label, candidate) => {
    expect(sanitizePostAuthReturnPath(candidate)).toBe('/dashboard')
  })
})
