import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FakeAuthSession } from '../test/authSession'
import type { AuthTokenEnvelopeResponse, ChallengeResponse } from '../types'
import { Login } from './Login'
import { WRONG_CODE_MESSAGE } from '../components/PhoneCodeStep/phoneCodeCopy'

interface LoginSession extends FakeAuthSession {
  verifyLoginCode: ReturnType<typeof vi.fn>
  verifySignupCode: ReturnType<typeof vi.fn>
  resendCode: ReturnType<typeof vi.fn>
  clearPendingChallenge: ReturnType<typeof vi.fn>
}

const session = vi.hoisted(
  (): LoginSession => ({
    sessionBootstrapFinished: true,
    authenticatedUser: null,
    signInWithPassword: vi.fn(),
    signUpWithCredentials: vi.fn(),
    verifyLoginCode: vi.fn(),
    verifySignupCode: vi.fn(),
    resendCode: vi.fn(),
    clearPendingChallenge: vi.fn(),
    enterDemoSandboxSession: vi.fn(),
    signOutAndClearStoredSession: vi.fn(),
    demoCredentialsConfiguredOnBuild: false,
    isDemoSession: false,
  }),
)

// The real AuthProvider is out of scope; the form is exercised against a stubbed session.
vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))

const authenticatedResponse = { status: 'authenticated' } as AuthTokenEnvelopeResponse

const challengeResponse = (overrides: Partial<ChallengeResponse> = {}): ChallengeResponse => ({
  status: 'challenge_required',
  purpose: 'login',
  challenge_token: 'fake-challenge-token',
  factor_type: 'sms',
  masked_phone: '(•••) •••-0142',
  code_expires_in_seconds: 300,
  resend_available_in_seconds: 30,
  voip_warning: false,
  ...overrides,
})

const Destination = () => <p>{`arrived at ${useLocation().pathname}`}</p>

const renderLogin = (entry = '/login') =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Destination />} />
      </Routes>
    </MemoryRouter>,
  )

const fillAndSubmit = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText('Email'), '  person@example.test ')
  await user.type(screen.getByLabelText('Password'), 'a-fake-password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('Login', () => {
  beforeEach(() => {
    session.signInWithPassword.mockReset()
    session.verifyLoginCode.mockReset()
    session.verifySignupCode.mockReset()
    session.resendCode.mockReset()
    session.clearPendingChallenge.mockReset()
    session.enterDemoSandboxSession.mockReset()
    session.demoCredentialsConfiguredOnBuild = false
  })

  it('signs in with trimmed credentials and goes to the dashboard', async () => {
    const user = userEvent.setup()
    session.signInWithPassword.mockResolvedValue(authenticatedResponse)
    renderLogin()
    await fillAndSubmit(user)
    expect(session.signInWithPassword).toHaveBeenCalledWith({
      email: 'person@example.test',
      password: 'a-fake-password',
    })
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('honours a safe returnTo path', async () => {
    const user = userEvent.setup()
    session.signInWithPassword.mockResolvedValue(authenticatedResponse)
    renderLogin('/login?returnTo=%2Fconnect')
    await fillAndSubmit(user)
    expect(await screen.findByText('arrived at /connect')).toBeInTheDocument()
  })

  it('ignores an unsafe returnTo path', async () => {
    const user = userEvent.setup()
    session.signInWithPassword.mockResolvedValue(authenticatedResponse)
    renderLogin('/login?returnTo=%2F%2Fevil.example.test')
    await fillAndSubmit(user)
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('shows an error and stays put when credentials are rejected', async () => {
    const user = userEvent.setup()
    session.signInWithPassword.mockRejectedValue(new Error('401'))
    renderLogin()
    await fillAndSubmit(user)
    expect(
      await screen.findByText('Email or password is incorrect. Please try again.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })

  it('shows a busy label while signing in', async () => {
    const user = userEvent.setup()
    let release: () => void = () => {}
    session.signInWithPassword.mockReturnValue(
      new Promise<AuthTokenEnvelopeResponse>(
        (resolve) => (release = () => resolve(authenticatedResponse)),
      ),
    )
    renderLogin()
    await fillAndSubmit(user)
    expect(await screen.findByRole('button', { name: 'Signing you in…' })).toBeDisabled()
    release()
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('hides the demo shortcut when demo credentials are not configured', () => {
    renderLogin()
    expect(screen.queryByRole('button', { name: 'Try the demo' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/register',
    )
  })

  it('enters the demo when configured', async () => {
    const user = userEvent.setup()
    session.demoCredentialsConfiguredOnBuild = true
    session.enterDemoSandboxSession.mockResolvedValue(authenticatedResponse)
    renderLogin()
    await user.click(screen.getByRole('button', { name: 'Try the demo' }))
    expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
  })

  it('reports when the demo is unavailable', async () => {
    const user = userEvent.setup()
    session.demoCredentialsConfiguredOnBuild = true
    session.enterDemoSandboxSession.mockRejectedValue(new Error('down'))
    renderLogin()
    await user.click(screen.getByRole('button', { name: 'Try the demo' }))
    expect(
      await screen.findByText('Demo login is not available right now. Try again shortly.'),
    ).toBeInTheDocument()
  })

  describe('code step', () => {
    const reachCodeStep = async (
      user: ReturnType<typeof userEvent.setup>,
      challenge: ChallengeResponse = challengeResponse(),
    ) => {
      session.signInWithPassword.mockResolvedValue(challenge)
      renderLogin()
      await fillAndSubmit(user)
      await screen.findByLabelText('Verification code')
    }

    it('moves to the code step with only the masked phone and no navigation', async () => {
      const user = userEvent.setup()
      await reachCodeStep(user)
      expect(screen.getByText('(•••) •••-0142')).toBeInTheDocument()
      expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
      expect(screen.queryByText(/arrived at/)).not.toBeInTheDocument()
      expect(session.verifyLoginCode).not.toHaveBeenCalled()
    })

    it('navigates to the dashboard only after the login code verifies', async () => {
      const user = userEvent.setup()
      let release: () => void = () => {}
      session.verifyLoginCode.mockReturnValue(new Promise<void>((resolve) => (release = resolve)))
      await reachCodeStep(user)
      await user.type(screen.getByLabelText('Verification code'), '123456')
      await user.click(screen.getByRole('button', { name: 'Verify' }))
      expect(session.verifyLoginCode).toHaveBeenCalledWith('123456')
      expect(screen.queryByText(/arrived at/)).not.toBeInTheDocument()
      expect(await screen.findByRole('button', { name: 'Verifying…' })).toBeDisabled()
      release()
      expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
    })

    it('honours returnTo after verification', async () => {
      const user = userEvent.setup()
      session.signInWithPassword.mockResolvedValue(challengeResponse())
      session.verifyLoginCode.mockResolvedValue(undefined)
      renderLogin('/login?returnTo=%2Fconnect')
      await fillAndSubmit(user)
      await user.type(await screen.findByLabelText('Verification code'), '123456')
      await user.click(screen.getByRole('button', { name: 'Verify' }))
      expect(await screen.findByText('arrived at /connect')).toBeInTheDocument()
    })

    it('shows an error and stays on the code step when the code is wrong', async () => {
      const user = userEvent.setup()
      session.verifyLoginCode.mockRejectedValue(new Error('401'))
      await reachCodeStep(user)
      await user.type(screen.getByLabelText('Verification code'), '000000')
      await user.click(screen.getByRole('button', { name: 'Verify' }))
      expect(
        await screen.findByText(WRONG_CODE_MESSAGE),
      ).toBeInTheDocument()
      expect(screen.queryByText(/arrived at/)).not.toBeInTheDocument()
    })

    it('confirms the phone for a signup challenge resumed at login', async () => {
      const user = userEvent.setup()
      session.verifySignupCode.mockResolvedValue(undefined)
      await reachCodeStep(user, challengeResponse({ purpose: 'signup' }))
      await user.type(screen.getByLabelText('Verification code'), '654321')
      await user.click(screen.getByRole('button', { name: 'Verify' }))
      expect(session.verifySignupCode).toHaveBeenCalledWith('654321')
      expect(session.verifyLoginCode).not.toHaveBeenCalled()
      expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
    })

    it('resends a code and shows the refreshed masked phone', async () => {
      const user = userEvent.setup()
      session.resendCode.mockResolvedValue(
        challengeResponse({ resend_available_in_seconds: 0, masked_phone: '(•••) •••-9999' }),
      )
      await reachCodeStep(user, challengeResponse({ resend_available_in_seconds: 0 }))
      await user.click(screen.getByRole('button', { name: 'Resend code' }))
      expect(await screen.findByText('(•••) •••-9999')).toBeInTheDocument()
    })

    it('reports a failed resend', async () => {
      const user = userEvent.setup()
      session.resendCode.mockRejectedValue(new Error('429'))
      await reachCodeStep(user, challengeResponse({ resend_available_in_seconds: 0 }))
      await user.click(screen.getByRole('button', { name: 'Resend code' }))
      expect(
        await screen.findByText('We could not send a new code. Try again shortly.'),
      ).toBeInTheDocument()
    })

    it('goes back to sign in and clears the pending challenge', async () => {
      const user = userEvent.setup()
      await reachCodeStep(user)
      await user.click(screen.getByRole('button', { name: 'Back to sign in' }))
      expect(session.clearPendingChallenge).toHaveBeenCalledTimes(1)
      expect(screen.getByLabelText('Email')).toBeInTheDocument()
      expect(screen.queryByLabelText('Verification code')).not.toBeInTheDocument()
    })
  })
})
