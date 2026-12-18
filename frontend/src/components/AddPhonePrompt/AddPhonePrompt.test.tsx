import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getProfile, startAddPhone, verifyAddPhone } from '../../api/client'
import type { ProfileResponse } from '../../types'
import { AddPhonePrompt } from './AddPhonePrompt'
import { WRONG_CODE_MESSAGE } from '../PhoneCodeStep/phoneCodeCopy'

vi.mock('../../api/client', () => ({
  getProfile: vi.fn(),
  startAddPhone: vi.fn(),
  verifyAddPhone: vi.fn(),
}))

const session = { isDemoSession: false }
vi.mock('../../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))

const mockedGetProfile = vi.mocked(getProfile)
const mockedStart = vi.mocked(startAddPhone)
const mockedVerify = vi.mocked(verifyAddPhone)

const makeProfile = (overrides: Partial<ProfileResponse> = {}): ProfileResponse => ({
  first_name: 'Test',
  last_name: 'Person',
  email: 'fake@example.com',
  masked_phone: null,
  phone_verified: false,
  age: 30,
  age_bracket: '25-34',
  age_consent_personalization: true,
  marketing_consent: false,
  employment_status: null,
  income_range: null,
  referral_source: null,
  financial_goals: [],
  profile_prompt_skip_count: 0,
  profile_completed: false,
  show_profile_prompt: false,
  ...overrides,
})

const httpFailure = (status: number) => {
  const failure = new AxiosError('failed')
  failure.response = { status } as AxiosError['response']
  return failure
}

const STARTED = {
  masked_phone: '(•••) •••-0142',
  code_expires_in_seconds: 600,
  resend_available_in_seconds: 30,
  voip_warning: false,
}

const openNumberForm = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Add phone' }))
}

const enterNumberAndSend = async (user: ReturnType<typeof userEvent.setup>) => {
  await openNumberForm(user)
  await user.type(screen.getByLabelText('Phone number'), '2125550142')
  await user.click(screen.getByRole('button', { name: 'Send code' }))
}

describe('AddPhonePrompt', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    session.isDemoSession = false
    mockedGetProfile.mockResolvedValue(makeProfile())
  })

  it('shows the banner when the phone is not verified', async () => {
    render(<AddPhonePrompt />)
    expect(
      await screen.findByText('Secure your account: add a phone number for two-step sign-in')
    ).toBeInTheDocument()
  })

  it('is hidden when the phone is verified', async () => {
    mockedGetProfile.mockResolvedValue(makeProfile({ phone_verified: true }))
    render(<AddPhonePrompt />)
    await waitFor(() => expect(mockedGetProfile).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Add phone' })).not.toBeInTheDocument()
  })

  it('is hidden for the demo session without fetching', async () => {
    session.isDemoSession = true
    render(<AddPhonePrompt />)
    expect(screen.queryByRole('button', { name: 'Add phone' })).not.toBeInTheDocument()
    expect(mockedGetProfile).not.toHaveBeenCalled()
  })

  it('renders nothing when the profile fails to load', async () => {
    mockedGetProfile.mockRejectedValue(httpFailure(500))
    render(<AddPhonePrompt />)
    await waitFor(() => expect(mockedGetProfile).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Add phone' })).not.toBeInTheDocument()
  })

  it('hides on Not now', async () => {
    const user = userEvent.setup()
    render(<AddPhonePrompt />)
    await user.click(await screen.findByRole('button', { name: 'Not now' }))
    expect(screen.queryByRole('button', { name: 'Add phone' })).not.toBeInTheDocument()
  })

  it('rejects an invalid number without calling the API', async () => {
    const user = userEvent.setup()
    render(<AddPhonePrompt />)
    await openNumberForm(user)
    await user.type(screen.getByLabelText('Phone number'), '123')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid 10-digit phone number.')
    expect(mockedStart).not.toHaveBeenCalled()
  })

  it('verifies a phone end to end and hides, showing only the masked number', async () => {
    const user = userEvent.setup()
    mockedStart.mockResolvedValue(STARTED)
    mockedVerify.mockResolvedValue(makeProfile({ phone_verified: true }))
    render(<AddPhonePrompt />)
    await enterNumberAndSend(user)
    expect(mockedStart).toHaveBeenCalledWith({ phone: '+12125550142' })
    expect(await screen.findByText('(•••) •••-0142')).toBeInTheDocument()
    expect(screen.queryByText(/2125550142/)).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Verification code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    await waitFor(() =>
      expect(mockedVerify).toHaveBeenCalledWith({ phone: '+12125550142', code: '123456' })
    )
    await waitFor(() => expect(screen.queryByLabelText('Verification code')).not.toBeInTheDocument())
  })

  it('hides when start returns 409', async () => {
    const user = userEvent.setup()
    mockedStart.mockRejectedValue(httpFailure(409))
    render(<AddPhonePrompt />)
    await enterNumberAndSend(user)
    await waitFor(() => expect(screen.queryByLabelText('Phone number')).not.toBeInTheDocument())
  })

  it('shows plain copy for a rejected number (400)', async () => {
    const user = userEvent.setup()
    mockedStart.mockRejectedValue(httpFailure(400))
    render(<AddPhonePrompt />)
    await enterNumberAndSend(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('That phone number was not accepted')
  })

  it('shows try-later copy on 429', async () => {
    const user = userEvent.setup()
    mockedStart.mockRejectedValue(httpFailure(429))
    render(<AddPhonePrompt />)
    await enterNumberAndSend(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('try again later')
  })

  it('shows wrong-code copy on a 400 verify and stays open', async () => {
    const user = userEvent.setup()
    mockedStart.mockResolvedValue(STARTED)
    mockedVerify.mockRejectedValue(httpFailure(400))
    render(<AddPhonePrompt />)
    await enterNumberAndSend(user)
    await user.type(await screen.findByLabelText('Verification code'), '000000')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(WRONG_CODE_MESSAGE)
    expect(screen.getByLabelText('Verification code')).toBeInTheDocument()
  })

  it('hides when verify returns 409', async () => {
    const user = userEvent.setup()
    mockedStart.mockResolvedValue(STARTED)
    mockedVerify.mockRejectedValue(httpFailure(409))
    render(<AddPhonePrompt />)
    await enterNumberAndSend(user)
    await user.type(await screen.findByLabelText('Verification code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    await waitFor(() => expect(screen.queryByLabelText('Verification code')).not.toBeInTheDocument())
  })
})
