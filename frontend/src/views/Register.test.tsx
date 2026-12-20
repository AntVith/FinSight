import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FakeAuthSession } from '../test/authSession'
import { Register } from './Register'

const session = vi.hoisted(
  (): FakeAuthSession => ({
    sessionBootstrapFinished: true,
    authenticatedUser: null,
    signInWithPassword: vi.fn(),
    signUpWithCredentials: vi.fn(),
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
      expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
      await user.type(screen.getByLabelText(/^Email/), 'not-an-email')
      await user.type(screen.getByLabelText('Password'), 'short')
      await user.click(screen.getByRole('button', { name: 'Continue' }))
      expect(screen.getByText('Enter your first name.')).toBeInTheDocument()
      expect(screen.getByText('Enter your last name.')).toBeInTheDocument()
      expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
      expect(screen.getByText('Password must be at least 10 characters.')).toBeInTheDocument()
      expect(screen.getByText('Accept the terms and privacy policy to continue.')).toBeInTheDocument()
      expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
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
      expect(screen.getByText('Step 2 of 2')).toBeInTheDocument()
      const underEighteen = new Date()
      underEighteen.setFullYear(underEighteen.getFullYear() - 10)
      await fillAboutYou(user, underEighteen.toISOString().slice(0, 10), '123')
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(screen.getByText('You must be 18 or older to create an account')).toBeInTheDocument()
      expect(screen.getByText('Enter a valid 10-digit phone number or leave it blank.')).toBeInTheDocument()
      expect(session.signUpWithCredentials).not.toHaveBeenCalled()
    })

    it('rejects a blank, impossible, or future date of birth', async () => {
      const user = userEvent.setup()
      renderRegister()
      await reachAboutYou(user)
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(screen.getByText('Enter a valid date of birth.')).toBeInTheDocument()

      const dateInput = screen.getByLabelText(/^Date of birth/)
      fireEvent.change(dateInput, { target: { value: '2021-02-31' } })
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(screen.getByText('Enter a valid date of birth.')).toBeInTheDocument()

      const nextYear = new Date().getFullYear() + 1
      fireEvent.change(dateInput, { target: { value: `${nextYear}-01-01` } })
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(screen.getByText('Enter a valid date of birth.')).toBeInTheDocument()
      expect(session.signUpWithCredentials).not.toHaveBeenCalled()
    })

    it('lets the user switch the phone country to Canada', async () => {
      const user = userEvent.setup()
      renderRegister()
      await reachAboutYou(user)
      const country = screen.getByLabelText(/^Country/)
      await user.selectOptions(country, 'CA')
      expect(country).toHaveValue('CA')
    })

    it('keeps entered values when going back', async () => {
      const user = userEvent.setup()
      renderRegister()
      await reachAboutYou(user)
      await user.click(screen.getByRole('button', { name: 'Back' }))
      expect(screen.getByLabelText(/^First name/)).toHaveValue(' Pat ')
      expect(screen.getByLabelText(/^Email/)).toHaveValue('person@example.test')
    })

    it('shows only the terms checkbox and sends default consents', async () => {
      const user = userEvent.setup()
      session.signUpWithCredentials.mockResolvedValue(undefined)
      renderRegister()
      await reachAboutYou(user)
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Back' }))
      expect(screen.getAllByRole('checkbox')).toHaveLength(1)
      await user.click(screen.getByRole('button', { name: 'Continue' }))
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
        age_consent_personalization: true,
        marketing_consent: false,
      })
    })

    it('links the terms label to /terms and /privacy', () => {
      renderRegister()
      expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms')
      expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy')
    })

    it('omits the phone when left blank and goes to the dashboard', async () => {
      const user = userEvent.setup()
      session.signUpWithCredentials.mockResolvedValue(undefined)
      renderRegister()
      await reachAboutYou(user)
      expect(screen.getByText('Optional. We do not verify this number and will not text it.')).toBeInTheDocument()
      await user.type(screen.getByLabelText(/^Date of birth/), '1990-04-12')
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(session.signUpWithCredentials).toHaveBeenCalledTimes(1)
      expect(session.signUpWithCredentials.mock.calls[0][0]).not.toHaveProperty('phone')
      expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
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
      let release: () => void = () => {}
      session.signUpWithCredentials.mockReturnValue(new Promise<void>((resolve) => (release = resolve)))
      renderRegister()
      await reachAboutYou(user)
      await fillAboutYou(user)
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(await screen.findByRole('button', { name: 'Creating your account…' })).toBeDisabled()
      release()
      expect(await screen.findByText('arrived at /dashboard')).toBeInTheDocument()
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

  it('does not ask for income, children, or student loans at sign-up', () => {
    renderRegister()
    expect(screen.queryByLabelText(/income/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/child/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/student|loan/i)).not.toBeInTheDocument()
  })
})
