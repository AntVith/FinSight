import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FakeAuthSession } from '../test/authSession'
import type { ChallengeResponse } from '../types'
import { Register } from './Register'
import { WRONG_CODE_MESSAGE } from '../components/PhoneCodeStep/phoneCodeCopy'

interface SignupSession extends FakeAuthSession {
  verifySignupCode: ReturnType<typeof vi.fn>
  resendCode: ReturnType<typeof vi.fn>
  clearPendingChallenge: ReturnType<typeof vi.fn>
}

const session = vi.hoisted(
  (): SignupSession => ({
    sessionBootstrapFinished: true,
    authenticatedUser: null,
    signInWithPassword: vi.fn(),
    signUpWithCredentials: vi.fn(),
    verifySignupCode: vi.fn(),
    resendCode: vi.fn(),
    clearPendingChallenge: vi.fn(),
    enterDemoSandboxSession: vi.fn(),
    signOutAndClearStoredSession: vi.fn(),
    demoCredentialsConfiguredOnBuild: false,
    isDemoSession: false,
  })
)

// The real AuthProvider is out of scope; the form is exercised against a stubbed session.
vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))

const Destination = () => <p>{`arrived at ${useLocation().pathname}`}</p>

const renderRegister = () =>
  render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Destination />} />
      </Routes>
    </MemoryRouter>
  )

type User = ReturnType<typeof userEvent.setup>

const fakeChallenge: ChallengeResponse = {
  status: 'challenge_required',
  purpose: 'signup',
  challenge_token: 'fake-challenge-token',
  factor_type: 'sms',
  masked_phone: '(•••) •••-0142',
  code_expires_in_seconds: 600,
  resend_available_in_seconds: 30,
  voip_warning: false,
}

const httpError = (status: number) =>
  new AxiosError('failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const fillAccount = async (user: User) => {
  await user.type(screen.getByLabelText(/^First name/), ' Pat ')
  await user.type(screen.getByLabelText(/^Last name/), ' Example ')
  await user.type(screen.getByLabelText(/^Email/), 'person@example.test')
  await user.type(screen.getByLabelText('Password'), 'a-fake-password')
  await user.click(screen.getByRole('checkbox', { name: /Terms of Service/ }))
}

const fillAboutYou = async (user: User, dateOfBirth = '1990-04-12', phone = '2125550142') => {
  await user.type(screen.getByLabelText(/^Date of birth/), dateOfBirth)
  await user.type(screen.getByLabelText(/^Phone number/), phone)
}

const reachAboutYou = async (user: User) => {
  await fillAccount(user)
  await user.click(screen.getByRole('button', { name: 'Continue' }))
}

describe('Register', () => {
  beforeEach(() => {
    for (const mocked of [
      session.signUpWithCredentials,
      session.verifySignupCode,
      session.resendCode,
      session.clearPendingChallenge,
      session.enterDemoSandboxSession,
    ]) {
      mocked.mockReset()
    }
    session.demoCredentialsConfiguredOnBuild = false
  })

  describe('step 1 validation', () => {
    it('shows field-level messages for blank, invalid, and unchecked fields', async () => {
      const user = userEvent.setup()
      renderRegister()
      expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
      await user.type(screen.getByLabelText(/^Email/), 'not-an-email')
      await user.type(screen.getByLabelText('Password'), 'short')
      await user.click(screen.getByRole('button', { name: 'Continue' }))
      expect(screen.getByText('Enter your first name.')).toBeInTheDocument()
      expect(screen.getByText('Enter your last name.')).toBeInTheDocument()
      expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
      expect(screen.getByText('Password must be at least 10 characters.')).toBeInTheDocument()
      expect(screen.getByText('Accept the terms and privacy policy to continue.')).toBeInTheDocument()
      expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
    })

    it('toggles password visibility', async () => {
      const user = userEvent.setup()
      renderRegister()
      const passwordInput = screen.getByLabelText('Password')
      expect(passwordInput).toHaveAttribute('type', 'password')
      await user.click(screen.getByRole('button', { name: 'Show' }))
      expect(passwordInput).toHaveAttribute('type', 'text')
    })

    it('shows a strength hint as the password grows', async () => {
      const user = userEvent.setup()
      renderRegister()
      const passwordInput = screen.getByLabelText('Password')
      await user.type(passwordInput, 'short')
      expect(screen.getByText(/Strength: Too short/)).toBeInTheDocument()
      await user.clear(passwordInput)
      await user.type(passwordInput, 'aaaaaaaaaaaa')
      expect(screen.getByText(/Strength: Fair/)).toBeInTheDocument()
      await user.clear(passwordInput)
      await user.type(passwordInput, 'Abcdefgh1234')
      expect(screen.getByText(/Strength: Strong/)).toBeInTheDocument()
    })

    it('has no SSN, address, or residence fields', () => {
      renderRegister()
      expect(screen.queryByLabelText(/social|ssn|address|residence/i)).not.toBeInTheDocument()
    })
  })

  describe('step 2 validation', () => {
    it('blocks an invalid phone and an under-18 date of birth', async () => {
      const user = userEvent.setup()
      renderRegister()
      await reachAboutYou(user)
      expect(screen.getByText('Step 2 of 3')).toBeInTheDocument()
      const underEighteen = new Date()
      underEighteen.setFullYear(underEighteen.getFullYear() - 10)
      await fillAboutYou(user, underEighteen.toISOString().slice(0, 10), '123')
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(screen.getByText('You must be 18 or older to create an account')).toBeInTheDocument()
      expect(screen.getByText('Enter a valid 10-digit phone number.')).toBeInTheDocument()
      expect(session.signUpWithCredentials).not.toHaveBeenCalled()
    })

    it('keeps entered values when going back', async () => {
      const user = userEvent.setup()
      renderRegister()
      await reachAboutYou(user)
      await user.click(screen.getByRole('button', { name: 'Back' }))
      expect(screen.getByLabelText(/^First name/)).toHaveValue(' Pat ')
      expect(screen.getByLabelText(/^Email/)).toHaveValue('person@example.test')
    })

    it('renders consents unchecked and sends false when untouched', async () => {
      const user = userEvent.setup()
      session.signUpWithCredentials.mockResolvedValue(fakeChallenge)
      renderRegister()
      await reachAboutYou(user)
      expect(
        screen.getByRole('checkbox', { name: 'Use my age and optional answers to personalize insights' })
      ).not.toBeChecked()
      expect(screen.getByRole('checkbox', { name: /product news/ })).not.toBeChecked()
      await fillAboutYou(user)
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(session.signUpWithCredentials).toHaveBeenCalledWith({
        email: 'person@example.test',
        password: 'a-fake-password',
        first_name: 'Pat',
        last_name: 'Example',
        phone: '+12125550142',
        date_of_birth: '1990-04-12',
        terms_accepted: true,
        age_consent_personalization: false,
        marketing_consent: false,
      })
    })

    it('sends true for consents the user ticks', async () => {
      const user = userEvent.setup()
      session.signUpWithCredentials.mockResolvedValue(fakeChallenge)
      renderRegister()
      await reachAboutYou(user)
      await fillAboutYou(user)
      await user.click(
        screen.getByRole('checkbox', { name: 'Use my age and optional answers to personalize insights' })
      )
      await user.click(screen.getByRole('checkbox', { name: /product news/ }))
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(session.signUpWithCredentials).toHaveBeenCalledWith(
        expect.objectContaining({ age_consent_personalization: true, marketing_consent: true })
      )
    })

    it.each([
      [409, 'An account with that email already exists. Go back to use a different email.'],
      [400, 'Some details were not accepted. Go back and check them.'],
      [429, 'Too many attempts. Try again later.'],
      [500, 'We could not create your account. Try again shortly.'],
    ])('explains a %i signup failure in plain copy', async (status, copy) => {
      const user = userEvent.setup()
      session.signUpWithCredentials.mockRejectedValue(httpError(status))
      renderRegister()
      await reachAboutYou(user)
      await fillAboutYou(user)
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(await screen.findByText(copy)).toBeInTheDocument()
    })

    it('shows a busy label while submitting', async () => {
      const user = userEvent.setup()
      let release: (value: ChallengeResponse) => void = () => {}
      session.signUpWithCredentials.mockReturnValue(
        new Promise<ChallengeResponse>((resolve) => (release = resolve))
      )
      renderRegister()
      await reachAboutYou(user)
      await fillAboutYou(user)
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(await screen.findByRole('button', { name: 'Creating your account…' })).toBeDisabled()
      release(fakeChallenge)
      expect(await screen.findByText('Step 3 of 3')).toBeInTheDocument()
    })
  })

  describe('step 3 code', () => {
    const reachCodeStep = async (user: User) => {
      session.signUpWithCredentials.mockResolvedValue(fakeChallenge)
      renderRegister()
      await reachAboutYou(user)
      await fillAboutYou(user)
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      await screen.findByText('Step 3 of 3')
    }

    it('shows only the masked phone with a seeded countdown', async () => {
      const user = userEvent.setup()
      await reachCodeStep(user)
      expect(screen.getByText('(•••) •••-0142')).toBeInTheDocument()
      expect(screen.queryByText(/2125550142/)).not.toBeInTheDocument()
      expect(screen.getByLabelText('Verification code')).toHaveAttribute('autocomplete', 'one-time-code')
      expect(screen.getByRole('button', { name: 'Resend code' })).toBeDisabled()
      expect(screen.getByText('Resend available in 30s')).toBeInTheDocument()
    })

    it('goes to the dashboard after the code verifies', async () => {
      const user = userEvent.setup()
      session.verifySignupCode.mockResolvedValue(undefined)
      await reachCodeStep(user)
      await user.type(screen.getByLabelText('Verification code'), '123456')
      await user.click(screen.getByRole('button', { name: 'Verify' }))
      expect(session.verifySignupCode).toHaveBeenCalledWith('123456')
      expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
    })

    it.each([
      [400, WRONG_CODE_MESSAGE],
      [429, 'Too many attempts. Try again later.'],
    ])('explains a %i verify failure and stays on the step', async (status, copy) => {
      const user = userEvent.setup()
      session.verifySignupCode.mockRejectedValue(httpError(status))
      await reachCodeStep(user)
      await user.type(screen.getByLabelText('Verification code'), '123456')
      await user.click(screen.getByRole('button', { name: 'Verify' }))
      expect(await screen.findByText(copy)).toBeInTheDocument()
      expect(screen.getByText('Step 3 of 3')).toBeInTheDocument()
    })

    it('resends a code and reports a rate limit in plain copy', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      try {
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
        session.resendCode
          .mockResolvedValueOnce({ ...fakeChallenge, resend_available_in_seconds: 5 })
          .mockRejectedValueOnce(httpError(429))
        await reachCodeStep(user)
        act(() => {
          vi.advanceTimersByTime(30_000)
        })
        await user.click(screen.getByRole('button', { name: 'Resend code' }))
        expect(await screen.findByText('Resend available in 5s')).toBeInTheDocument()
        act(() => {
          vi.advanceTimersByTime(5_000)
        })
        await user.click(screen.getByRole('button', { name: 'Resend code' }))
        expect(await screen.findByText('Too many codes requested. Try again later.')).toBeInTheDocument()
      } finally {
        vi.useRealTimers()
      }
    })

    it('starts over and clears the pending challenge', async () => {
      const user = userEvent.setup()
      await reachCodeStep(user)
      await user.click(screen.getByRole('button', { name: 'Use a different phone number or email' }))
      expect(session.clearPendingChallenge).toHaveBeenCalled()
      expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
    })
  })

  describe('demo shortcut', () => {
    it('hides the demo shortcut when not configured', () => {
      renderRegister()
      expect(screen.queryByRole('button', { name: 'Try the demo' })).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
    })

    it('enters the demo when configured, and reports failures', async () => {
      const user = userEvent.setup()
      session.demoCredentialsConfiguredOnBuild = true
      session.enterDemoSandboxSession.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(undefined)
      renderRegister()
      await user.click(screen.getByRole('button', { name: 'Try the demo' }))
      expect(await screen.findByText('Demo login is not available right now. Try again shortly.')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Try the demo' }))
      expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
    })
  })
})
