import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { applyAuthenticatedEnvelope } from '../api/client'
import { triggerAuthExpiredNavigator } from '../auth/authExpiredNavigator'
import { server } from '../test/server'
import type { AuthRegisterPayload, AuthTokenEnvelopeResponse, ChallengeResponse } from '../types'
import { AuthProvider, useAuthenticatedSession } from './AuthContext'

const API = 'http://api.test'

const FAKE_EMAIL = 'user@example.test'
const FAKE_PASSWORD = 'fake-password-1'

const registerPayload: AuthRegisterPayload = {
  first_name: 'Pat',
  last_name: 'Example',
  email: 'new@example.test',
  password: FAKE_PASSWORD,
  phone: '(212) 555-0100',
  date_of_birth: '1990-04-12',
  terms_accepted: true,
}

const challenge = (purpose: ChallengeResponse['purpose'], token = 'fake-challenge'): ChallengeResponse => ({
  status: 'challenge_required',
  purpose,
  challenge_token: token,
  factor_type: 'sms',
  masked_phone: '***-***-0100',
  code_expires_in_seconds: 600,
  resend_available_in_seconds: 30,
  voip_warning: false,
})

const envelope = (email = FAKE_EMAIL): AuthTokenEnvelopeResponse => ({
  status: 'authenticated',
  access_token: 'fake-access',
  refresh_token: 'fake-refresh',
  token_type: 'Bearer',
  expires_in: 900,
  user: { id: 7, email },
})

const LocationProbe = () => <p data-testid="location">{useLocation().pathname}</p>

const wrapper = ({ children }: { children: ReactNode }) => (
  <MemoryRouter initialEntries={['/dashboard']}>
    <AuthProvider>
      {children}
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </AuthProvider>
  </MemoryRouter>
)

const renderSession = async () => {
  const rendered = renderHook(() => useAuthenticatedSession(), { wrapper })
  await waitFor(() => expect(rendered.result.current.sessionBootstrapFinished).toBe(true))
  return rendered
}

describe('AuthProvider', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('starts signed out when nothing is persisted', async () => {
    const { result } = await renderSession()
    expect(result.current.authenticatedUser).toBeNull()
    expect(result.current.isDemoSession).toBe(false)
  })

  it('restores a persisted session during hydration', async () => {
    applyAuthenticatedEnvelope(envelope(), null)
    const { result } = await renderSession()
    expect(result.current.authenticatedUser).toEqual({ id: 7, email: FAKE_EMAIL })
  })

  it('stays signed out when only a token is persisted without a user snapshot', async () => {
    sessionStorage.setItem('finsight_access_token', 'orphan-token')
    const { result } = await renderSession()
    expect(result.current.authenticatedUser).toBeNull()
  })

  it('signs in with valid credentials', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => HttpResponse.json(envelope())))
    const { result } = await renderSession()
    await act(async () => {
      await result.current.signInWithPassword({ email: FAKE_EMAIL, password: FAKE_PASSWORD })
    })
    expect(result.current.authenticatedUser).toEqual({ id: 7, email: FAKE_EMAIL })
    expect(sessionStorage.length).toBeGreaterThan(0)
    expect(localStorage.length).toBe(0)
  })

  it('rejects a failed login and stays signed out', async () => {
    server.use(
      http.post(`${API}/api/auth/login`, () => HttpResponse.json({ error: 'invalid' }, { status: 401 }))
    )
    const { result } = await renderSession()
    await act(async () => {
      await expect(
        result.current.signInWithPassword({ email: FAKE_EMAIL, password: 'wrong-password' })
      ).rejects.toMatchObject({ response: { status: 401 } })
    })
    expect(result.current.authenticatedUser).toBeNull()
  })

  it('registers, holds the signup challenge, and signs in only after the code is verified', async () => {
    let verifiedBody: unknown = null
    server.use(
      http.post(`${API}/api/auth/register`, () => HttpResponse.json(challenge('signup'), { status: 201 })),
      http.post(`${API}/api/auth/verify-phone`, async ({ request }) => {
        verifiedBody = await request.json()
        return HttpResponse.json(envelope('new@example.test'))
      })
    )
    const { result } = await renderSession()
    await act(async () => {
      await result.current.signUpWithCredentials(registerPayload)
    })
    expect(result.current.pendingChallenge?.purpose).toBe('signup')
    expect(result.current.authenticatedUser).toBeNull()
    expect(sessionStorage.length).toBe(0)

    await act(async () => {
      await result.current.verifySignupCode('123456')
    })
    expect(verifiedBody).toEqual({ challenge_token: 'fake-challenge', code: '123456' })
    expect(result.current.authenticatedUser?.email).toBe('new@example.test')
    expect(result.current.pendingChallenge).toBeNull()
  })

  it('keeps the challenge and stays signed out when a code is rejected', async () => {
    server.use(
      http.post(`${API}/api/auth/register`, () => HttpResponse.json(challenge('signup'), { status: 201 })),
      http.post(`${API}/api/auth/verify-phone`, () => HttpResponse.json({ error: 'invalid code' }, { status: 400 }))
    )
    const { result } = await renderSession()
    await act(async () => {
      await result.current.signUpWithCredentials(registerPayload)
    })
    await act(async () => {
      await expect(result.current.verifySignupCode('000000')).rejects.toMatchObject({
        response: { status: 400 },
      })
    })
    expect(result.current.pendingChallenge).not.toBeNull()
    expect(result.current.authenticatedUser).toBeNull()
  })

  it('returns a login challenge without applying tokens, then completes with the code', async () => {
    server.use(
      http.post(`${API}/api/auth/login`, () => HttpResponse.json(challenge('login'))),
      http.post(`${API}/api/auth/login/verify`, () => HttpResponse.json(envelope()))
    )
    const { result } = await renderSession()
    let loginResult: Awaited<ReturnType<typeof result.current.signInWithPassword>> | null = null
    await act(async () => {
      loginResult = await result.current.signInWithPassword({ email: FAKE_EMAIL, password: FAKE_PASSWORD })
    })
    expect(loginResult).toMatchObject({ status: 'challenge_required' })
    expect(result.current.authenticatedUser).toBeNull()
    expect(sessionStorage.length).toBe(0)

    await act(async () => {
      await result.current.verifyLoginCode('123456')
    })
    expect(result.current.authenticatedUser).toEqual({ id: 7, email: FAKE_EMAIL })
    expect(result.current.pendingChallenge).toBeNull()
  })

  it('replaces the pending challenge on resend and can clear it', async () => {
    server.use(
      http.post(`${API}/api/auth/register`, () => HttpResponse.json(challenge('signup'), { status: 201 })),
      http.post(`${API}/api/auth/resend-code`, async ({ request }) => {
        const body = (await request.json()) as { challenge_token: string }
        return HttpResponse.json(challenge('signup', `${body.challenge_token}-2`))
      })
    )
    const { result } = await renderSession()
    await act(async () => {
      await result.current.signUpWithCredentials(registerPayload)
    })
    await act(async () => {
      await result.current.resendCode()
    })
    expect(result.current.pendingChallenge?.challenge_token).toBe('fake-challenge-2')
    act(() => {
      result.current.clearPendingChallenge()
    })
    expect(result.current.pendingChallenge).toBeNull()
  })

  it('rejects code actions when no challenge is pending', async () => {
    const { result } = await renderSession()
    await act(async () => {
      await expect(result.current.verifySignupCode('123456')).rejects.toThrow('No verification is pending')
      await expect(result.current.verifyLoginCode('123456')).rejects.toThrow('No verification is pending')
      await expect(result.current.resendCode()).rejects.toThrow('No verification is pending')
    })
  })

  it('signs out and clears local state', async () => {
    let revokedToken = ''
    server.use(
      http.post(`${API}/api/auth/logout`, async ({ request }) => {
        const body = (await request.json()) as { refresh_token: string }
        revokedToken = body.refresh_token
        return new HttpResponse(null, { status: 204 })
      })
    )
    applyAuthenticatedEnvelope(envelope(), null)
    const { result } = await renderSession()
    await act(async () => {
      await result.current.signOutAndClearStoredSession()
    })
    expect(revokedToken).toBe('fake-refresh')
    expect(result.current.authenticatedUser).toBeNull()
    expect(sessionStorage.length).toBe(0)
  })

  it('still clears local state when the server revoke fails', async () => {
    server.use(http.post(`${API}/api/auth/logout`, () => HttpResponse.error()))
    applyAuthenticatedEnvelope(envelope(), null)
    const { result } = await renderSession()
    await act(async () => {
      await result.current.signOutAndClearStoredSession()
    })
    expect(result.current.authenticatedUser).toBeNull()
    expect(sessionStorage.length).toBe(0)
  })

  describe('demo session', () => {
    it('reports demo credentials as unconfigured and throws on demo login', async () => {
      const { result } = await renderSession()
      expect(result.current.demoCredentialsConfiguredOnBuild).toBe(false)
      await act(async () => {
        await expect(result.current.enterDemoSandboxSession()).rejects.toThrow(
          'Demo credentials are not configured'
        )
      })
      expect(result.current.authenticatedUser).toBeNull()
    })

    it('refuses a demo account that answers with a challenge', async () => {
      vi.stubEnv('VITE_DEMO_EMAIL', 'demo@example.test')
      vi.stubEnv('VITE_DEMO_PASSWORD', 'fake-demo-password')
      server.use(http.post(`${API}/api/auth/login`, () => HttpResponse.json(challenge('login'))))
      const { result } = await renderSession()
      await act(async () => {
        await expect(result.current.enterDemoSandboxSession()).rejects.toThrow(
          'Demo account requires a verification code'
        )
      })
      expect(result.current.authenticatedUser).toBeNull()
    })

    it('signs in with the configured demo credentials', async () => {
      vi.stubEnv('VITE_DEMO_EMAIL', 'Demo@Example.test')
      vi.stubEnv('VITE_DEMO_PASSWORD', 'fake-demo-password')
      let submitted: { email: string; password: string } | null = null
      server.use(
        http.post(`${API}/api/auth/login`, async ({ request }) => {
          submitted = (await request.json()) as { email: string; password: string }
          return HttpResponse.json(envelope('demo@example.test'))
        })
      )
      const { result } = await renderSession()
      expect(result.current.demoCredentialsConfiguredOnBuild).toBe(true)
      expect(result.current.isDemoSession).toBe(false)
      await act(async () => {
        await result.current.enterDemoSandboxSession()
      })
      expect(submitted).toEqual({ email: 'Demo@Example.test', password: 'fake-demo-password' })
      expect(result.current.authenticatedUser?.email).toBe('demo@example.test')
      expect(result.current.isDemoSession).toBe(true)
    })
  })

  it('clears the user and navigates to /login when the session expires', async () => {
    applyAuthenticatedEnvelope(envelope(), null)
    const { result } = await renderSession()
    expect(screen.getByTestId('location')).toHaveTextContent('/dashboard')
    expect(result.current.authenticatedUser).not.toBeNull()

    act(() => {
      triggerAuthExpiredNavigator()
    })

    expect(result.current.authenticatedUser).toBeNull()
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
  })
})

describe('useAuthenticatedSession', () => {
  it('throws when used outside AuthProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<HookConsumer />)).toThrow('useAuthenticatedSession must wrap AuthProvider')
  })
})

const HookConsumer = () => {
  useAuthenticatedSession()
  return null
}
