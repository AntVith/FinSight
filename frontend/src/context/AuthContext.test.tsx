import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { applyAuthenticatedEnvelope } from '../api/client'
import { triggerAuthExpiredNavigator } from '../auth/authExpiredNavigator'
import { server } from '../test/server'
import type { AuthTokenEnvelopeResponse } from '../types'
import { AuthProvider, useAuthenticatedSession } from './AuthContext'

const API = 'http://api.test'

const FAKE_EMAIL = 'user@example.test'
const FAKE_PASSWORD = 'fake-password-1'

const envelope = (email = FAKE_EMAIL): AuthTokenEnvelopeResponse => ({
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

  it('registers a new account and signs in', async () => {
    let registeredEmail = ''
    server.use(
      http.post(`${API}/api/auth/register`, async ({ request }) => {
        const body = (await request.json()) as { email: string }
        registeredEmail = body.email
        return HttpResponse.json(envelope(body.email), { status: 201 })
      })
    )
    const { result } = await renderSession()
    await act(async () => {
      await result.current.signUpWithCredentials({
        first_name: 'Pat',
        last_name: 'Example',
        email: 'new@example.test',
        password: FAKE_PASSWORD,
        date_of_birth: '1990-04-12',
        terms_accepted: true,
      })
    })
    expect(registeredEmail).toBe('new@example.test')
    expect(result.current.authenticatedUser?.email).toBe('new@example.test')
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
