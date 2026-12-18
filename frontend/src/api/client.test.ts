import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { registerAuthExpiredNavigator, unregisterAuthExpiredNavigator } from '../auth/authExpiredNavigator'
import { server } from '../test/server'
import type { AuthRegisterPayload, AuthTokenEnvelopeResponse, ChallengeResponse, ProfileResponse } from '../types'
import {
  applyAuthenticatedEnvelope,
  exchangePublicToken,
  fetchAccounts,
  fetchInsights,
  fetchItems,
  fetchLinkToken,
  fetchTransactions,
  getProfile,
  loginWithCredentials,
  logoutRevokingRefreshServerSide,
  readPersistedAuthBootstrap,
  registerAccount,
  resendCode,
  startAddPhone,
  syncTransactions,
  updateProfile,
  verifyAddPhone,
  verifyLoginChallenge,
  verifyPhone,
} from './client'

const API = 'http://api.test'

const registerPayload: AuthRegisterPayload = {
  first_name: 'Pat',
  last_name: 'Example',
  email: 'person@example.test',
  password: 'a-fake-password',
  phone: '(212) 555-0100',
  date_of_birth: '1990-04-12',
  terms_accepted: true,
}

const challenge = (purpose: ChallengeResponse['purpose'] = 'signup'): ChallengeResponse => ({
  status: 'challenge_required',
  purpose,
  challenge_token: 'fake-challenge',
  factor_type: 'sms',
  masked_phone: '***-***-0100',
  code_expires_in_seconds: 600,
  resend_available_in_seconds: 30,
  voip_warning: false,
})

const profile: ProfileResponse = {
  first_name: 'Pat',
  last_name: 'Example',
  email: 'person@example.test',
  masked_phone: '***-***-0100',
  phone_verified: true,
  age: 34,
  age_bracket: '25-34',
  profile_completed: false,
  age_consent_personalization: false,
  marketing_consent: false,
  employment_status: null,
  income_range: null,
  referral_source: null,
  financial_goals: [],
  profile_prompt_skip_count: 0,
  show_profile_prompt: true,
}

const envelope = (access: string, refresh: string): AuthTokenEnvelopeResponse => ({
  status: 'authenticated',
  access_token: access,
  refresh_token: refresh,
  token_type: 'Bearer',
  expires_in: 900,
  user: { id: 7, email: 'person@example.test' },
})

const signIn = (access = 'access-1', refresh = 'refresh-1') => {
  applyAuthenticatedEnvelope(envelope(access, refresh), null)
}

describe('api client', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('authenticated envelope persistence', () => {
    it('persists the session and exposes it through the bootstrap reader', () => {
      const user = applyAuthenticatedEnvelope(envelope('a', 'r'), null)
      expect(user).toEqual({ id: 7, email: 'person@example.test' })
      expect(readPersistedAuthBootstrap()).toEqual({
        accessToken: 'a',
        refreshToken: 'r',
        userSnapshot: { id: 7, email: 'person@example.test' },
      })
    })

    it('reuses the fallback user for refresh envelopes', () => {
      const user = applyAuthenticatedEnvelope(
        { access_token: 'a2', refresh_token: 'r2', token_type: 'Bearer', expires_in: 900 },
        { id: 1, email: 'prior@example.test' }
      )
      expect(user.email).toBe('prior@example.test')
    })

    it('throws and clears storage when no user can be determined', () => {
      signIn()
      expect(() =>
        applyAuthenticatedEnvelope(
          { access_token: 'a', refresh_token: 'r', token_type: 'Bearer', expires_in: 1 },
          null
        )
      ).toThrow('Missing authenticated user identification')
      expect(readPersistedAuthBootstrap().accessToken).toBeNull()
    })
  })

  describe('request interceptor', () => {
    it('attaches the bearer token to protected routes', async () => {
      signIn('access-xyz')
      let seenAuthorization: string | null = null
      server.use(
        http.get(`${API}/api/items`, ({ request }) => {
          seenAuthorization = request.headers.get('Authorization')
          return HttpResponse.json([{ id: 1, institution_name: 'Test Bank', linked_at: 'x' }])
        })
      )
      const items = await fetchItems()
      expect(items).toHaveLength(1)
      expect(seenAuthorization).toBe('Bearer access-xyz')
    })

    it('does not attach the token to public auth routes', async () => {
      signIn('access-xyz')
      let seenAuthorization: string | null = 'unset'
      server.use(
        http.post(`${API}/api/auth/login`, ({ request }) => {
          seenAuthorization = request.headers.get('Authorization')
          return HttpResponse.json(envelope('a', 'r'))
        })
      )
      await loginWithCredentials({ email: 'person@example.test', password: 'a-fake-password' })
      expect(seenAuthorization).toBeNull()
    })

    it('sends no Authorization header when signed out', async () => {
      let seenAuthorization: string | null = 'unset'
      server.use(
        http.get(`${API}/api/accounts`, ({ request }) => {
          seenAuthorization = request.headers.get('Authorization')
          return HttpResponse.json([])
        })
      )
      await fetchAccounts()
      expect(seenAuthorization).toBeNull()
    })
  })

  describe('endpoint helpers', () => {
    it('registers an account and returns the signup challenge', async () => {
      let body: unknown = null
      server.use(
        http.post(`${API}/api/auth/register`, async ({ request }) => {
          body = await request.json()
          return HttpResponse.json(challenge(), { status: 201 })
        })
      )
      const result = await registerAccount(registerPayload)
      expect(result.status).toBe('challenge_required')
      expect(body).toEqual(registerPayload)
    })

    it('verifies the signup code and returns tokens', async () => {
      let body: unknown = null
      server.use(
        http.post(`${API}/api/auth/verify-phone`, async ({ request }) => {
          body = await request.json()
          return HttpResponse.json(envelope('a', 'r'))
        })
      )
      const result = await verifyPhone({ challenge_token: 'fake-challenge', code: '123456' })
      expect(result.user.id).toBe(7)
      expect(body).toEqual({ challenge_token: 'fake-challenge', code: '123456' })
    })

    it('resends a code for an open challenge', async () => {
      let body: unknown = null
      server.use(
        http.post(`${API}/api/auth/resend-code`, async ({ request }) => {
          body = await request.json()
          return HttpResponse.json(challenge('login'))
        })
      )
      const result = await resendCode('fake-challenge')
      expect(result.purpose).toBe('login')
      expect(body).toEqual({ challenge_token: 'fake-challenge' })
    })

    it('returns either a challenge or tokens from login', async () => {
      server.use(http.post(`${API}/api/auth/login`, () => HttpResponse.json(challenge('login'))))
      const challenged = await loginWithCredentials({ email: 'a@example.test', password: 'a-fake-password' })
      expect(challenged.status).toBe('challenge_required')

      server.use(http.post(`${API}/api/auth/login`, () => HttpResponse.json(envelope('a', 'r'))))
      const authenticated = await loginWithCredentials({ email: 'a@example.test', password: 'a-fake-password' })
      expect(authenticated.status).toBe('authenticated')
    })

    it('verifies a login code without attaching a bearer token', async () => {
      signIn('access-xyz')
      let seenAuthorization: string | null = 'unset'
      server.use(
        http.post(`${API}/api/auth/login/verify`, ({ request }) => {
          seenAuthorization = request.headers.get('Authorization')
          return HttpResponse.json(envelope('a', 'r'))
        })
      )
      const result = await verifyLoginChallenge({ challenge_token: 'fake-challenge', code: '123456' })
      expect(result.status).toBe('authenticated')
      expect(seenAuthorization).toBeNull()
    })

    it('reads and updates the profile', async () => {
      signIn()
      let body: unknown = null
      server.use(
        http.get(`${API}/api/profile`, () => HttpResponse.json(profile)),
        http.put(`${API}/api/profile`, async ({ request }) => {
          body = await request.json()
          return HttpResponse.json({ ...profile, employment_status: 'student' })
        })
      )
      expect((await getProfile()).first_name).toBe('Pat')
      const updated = await updateProfile({ employment_status: 'student', skipped: false })
      expect(updated.employment_status).toBe('student')
      expect(body).toEqual({ employment_status: 'student', skipped: false })
    })

    it('starts and verifies adding a phone', async () => {
      signIn()
      const bodies: unknown[] = []
      server.use(
        http.post(`${API}/api/profile/phone`, async ({ request }) => {
          bodies.push(await request.json())
          return HttpResponse.json({
            masked_phone: '***-***-0100',
            code_expires_in_seconds: 600,
            resend_available_in_seconds: 30,
            voip_warning: false,
          })
        }),
        http.post(`${API}/api/profile/phone/verify`, async ({ request }) => {
          bodies.push(await request.json())
          return HttpResponse.json(profile)
        })
      )
      expect((await startAddPhone({ phone: '2125550100' })).masked_phone).toBe('***-***-0100')
      expect((await verifyAddPhone({ phone: '2125550100', code: '123456' })).phone_verified).toBe(true)
      expect(bodies).toEqual([{ phone: '2125550100' }, { phone: '2125550100', code: '123456' }])
    })

    it('fetches a link token', async () => {
      server.use(http.get(`${API}/api/link/token`, () => HttpResponse.json({ link_token: 'fake-link-token' })))
      expect((await fetchLinkToken()).link_token).toBe('fake-link-token')
    })

    it('exchanges a public token with the institution name', async () => {
      let body: unknown = null
      server.use(
        http.post(`${API}/api/link/exchange`, async ({ request }) => {
          body = await request.json()
          return HttpResponse.json({ status: 'success' })
        })
      )
      await exchangePublicToken('fake-public-token', 'Test Bank')
      expect(body).toEqual({ public_token: 'fake-public-token', institution_name: 'Test Bank' })
    })

    it('triggers a sync', async () => {
      server.use(http.post(`${API}/api/transactions/sync`, () => HttpResponse.json({ status: 'accepted' }, { status: 202 })))
      expect((await syncTransactions()).status).toBe('accepted')
    })

    it('fetches insights', async () => {
      server.use(http.get(`${API}/api/insights`, () => HttpResponse.json({ status: 'no insights yet' })))
      expect((await fetchInsights()).status).toBe('no insights yet')
    })

    it.each([
      ['transactions', fetchTransactions, '/api/transactions'],
      ['items', fetchItems, '/api/items'],
      ['accounts', fetchAccounts, '/api/accounts'],
    ])('normalises null %s payloads to an empty list', async (_name, fetcher, path) => {
      server.use(http.get(`${API}${path}`, () => HttpResponse.json(null)))
      expect(await fetcher()).toEqual([])
    })

    it('returns transaction rows when present', async () => {
      server.use(http.get(`${API}/api/transactions`, () => HttpResponse.json([{ ID: 1 }])))
      expect(await fetchTransactions()).toHaveLength(1)
    })
  })

  describe('logout', () => {
    it('clears local storage even when there is no refresh token', async () => {
      await logoutRevokingRefreshServerSide()
      expect(readPersistedAuthBootstrap().accessToken).toBeNull()
    })

    it('revokes the refresh token server-side after clearing locally', async () => {
      signIn('a', 'refresh-to-revoke')
      let body: unknown = null
      server.use(
        http.post(`${API}/api/auth/logout`, async ({ request }) => {
          body = await request.json()
          return new HttpResponse(null, { status: 204 })
        })
      )
      await logoutRevokingRefreshServerSide()
      expect(body).toEqual({ refresh_token: 'refresh-to-revoke' })
      expect(readPersistedAuthBootstrap().refreshToken).toBeNull()
    })

    it('swallows revoke failures', async () => {
      signIn()
      server.use(http.post(`${API}/api/auth/logout`, () => HttpResponse.json({ error: 'x' }, { status: 500 })))
      await expect(logoutRevokingRefreshServerSide()).resolves.toBeUndefined()
    })
  })

  describe('response interceptor', () => {
    const expired = vi.fn()

    beforeEach(() => {
      expired.mockReset()
      registerAuthExpiredNavigator(expired)
    })

    afterEach(() => {
      unregisterAuthExpiredNavigator(expired)
    })

    it('passes non-401 errors through without refreshing', async () => {
      signIn()
      server.use(http.get(`${API}/api/items`, () => HttpResponse.json({ error: 'boom' }, { status: 500 })))
      await expect(fetchItems()).rejects.toMatchObject({ response: { status: 500 } })
      expect(expired).not.toHaveBeenCalled()
    })

    it('rejects network errors that carry no response', async () => {
      server.use(http.get(`${API}/api/items`, () => HttpResponse.error()))
      await expect(fetchItems()).rejects.toBeDefined()
    })

    it.each([
      ['login', () => loginWithCredentials({ email: 'a@example.test', password: 'a-fake-password' }), 'post', '/api/auth/login'],
      ['register', () => registerAccount(registerPayload), 'post', '/api/auth/register'],
    ] as const)('does not refresh on a 401 from %s', async (_name, call, _verb, path) => {
      let refreshCalls = 0
      server.use(
        http.post(`${API}${path}`, () => HttpResponse.json({ error: 'nope' }, { status: 401 })),
        http.post(`${API}/api/auth/refresh`, () => {
          refreshCalls += 1
          return HttpResponse.json(envelope('a', 'r'))
        })
      )
      await expect(call()).rejects.toMatchObject({ response: { status: 401 } })
      expect(refreshCalls).toBe(0)
      expect(expired).not.toHaveBeenCalled()
    })

    it('refreshes once on 401 and retries the original request with the new token', async () => {
      signIn('stale-access', 'refresh-1')
      const seenTokens: Array<string | null> = []
      server.use(
        http.get(`${API}/api/items`, ({ request }) => {
          const authorization = request.headers.get('Authorization')
          seenTokens.push(authorization)
          if (authorization === 'Bearer fresh-access') {
            return HttpResponse.json([{ id: 1, institution_name: 'Test Bank', linked_at: 'x' }])
          }
          return HttpResponse.json({ error: 'expired' }, { status: 401 })
        }),
        http.post(`${API}/api/auth/refresh`, () =>
          HttpResponse.json({ access_token: 'fresh-access', refresh_token: 'refresh-2', token_type: 'Bearer', expires_in: 900 })
        )
      )

      const items = await fetchItems()
      expect(items).toHaveLength(1)
      expect(seenTokens).toEqual(['Bearer stale-access', 'Bearer fresh-access'])
      expect(readPersistedAuthBootstrap().refreshToken).toBe('refresh-2')
      expect(expired).not.toHaveBeenCalled()
    })

    it('shares a single refresh across concurrent 401s', async () => {
      signIn('stale-access', 'refresh-1')
      let refreshCalls = 0
      let unauthorizedCount = 0
      let releaseRefresh: () => void = () => {}
      const allRequestsRejected = new Promise<void>((resolve) => {
        releaseRefresh = resolve
      })
      const guarded = (path: string) =>
        http.get(`${API}${path}`, ({ request }) => {
          if (request.headers.get('Authorization') === 'Bearer fresh-access') {
            return HttpResponse.json([])
          }
          unauthorizedCount += 1
          if (unauthorizedCount === 3) {
            releaseRefresh()
          }
          return HttpResponse.json({ error: 'expired' }, { status: 401 })
        })
      server.use(
        guarded('/api/items'),
        guarded('/api/accounts'),
        guarded('/api/transactions'),
        http.post(`${API}/api/auth/refresh`, async () => {
          refreshCalls += 1
          // Hold the refresh until every concurrent request has been rejected, so the test is deterministic.
          await allRequestsRejected
          return HttpResponse.json({ access_token: 'fresh-access', refresh_token: 'refresh-2', token_type: 'Bearer', expires_in: 900 })
        })
      )

      await Promise.all([fetchItems(), fetchAccounts(), fetchTransactions()])
      expect(refreshCalls).toBe(1)
    })

    it('expires the session when the refresh token is missing', async () => {
      server.use(http.get(`${API}/api/items`, () => HttpResponse.json({ error: 'expired' }, { status: 401 })))
      await expect(fetchItems()).rejects.toMatchObject({ response: { status: 401 } })
      expect(expired).toHaveBeenCalledTimes(1)
    })

    it('expires the session when the refresh call fails', async () => {
      signIn()
      server.use(
        http.get(`${API}/api/items`, () => HttpResponse.json({ error: 'expired' }, { status: 401 })),
        http.post(`${API}/api/auth/refresh`, () => HttpResponse.json({ error: 'revoked' }, { status: 401 }))
      )
      await expect(fetchItems()).rejects.toMatchObject({ response: { status: 401 } })
      expect(expired).toHaveBeenCalledTimes(1)
      expect(readPersistedAuthBootstrap().accessToken).toBeNull()
    })

    it('gives up when the retried request is still unauthorised', async () => {
      signIn()
      server.use(
        http.get(`${API}/api/items`, () => HttpResponse.json({ error: 'expired' }, { status: 401 })),
        http.post(`${API}/api/auth/refresh`, () =>
          HttpResponse.json({ access_token: 'fresh-access', refresh_token: 'refresh-2', token_type: 'Bearer', expires_in: 900 })
        )
      )
      await expect(fetchItems()).rejects.toMatchObject({ response: { status: 401 } })
      expect(expired).toHaveBeenCalledTimes(1)
      expect(readPersistedAuthBootstrap().accessToken).toBeNull()
    })

    it('falls back to a hard redirect when no navigator is registered', async () => {
      unregisterAuthExpiredNavigator(expired)
      const assign = vi.fn()
      vi.stubGlobal('location', { ...window.location, assign })
      try {
        server.use(http.get(`${API}/api/items`, () => HttpResponse.json({ error: 'expired' }, { status: 401 })))
        await expect(fetchItems()).rejects.toMatchObject({ response: { status: 401 } })
        expect(assign).toHaveBeenCalledWith('/login')
      } finally {
        vi.unstubAllGlobals()
      }
    })
  })
})
