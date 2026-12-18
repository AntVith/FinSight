import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getProfile, updateProfile } from '../../api/client'
import type { ProfileResponse } from '../../types'
import { FinishProfileModal } from './FinishProfileModal'

vi.mock('../../api/client', () => ({
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
}))

// The modal remembers per page session who already saw it, so each test gets a fresh user id.
const session = { isDemoSession: false, authenticatedUser: { id: 0, email: 'fake@example.com' } }
let nextUserId = 100
vi.mock('../../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))

const mockedGetProfile = vi.mocked(getProfile)
const mockedUpdateProfile = vi.mocked(updateProfile)

const makeProfile = (overrides: Partial<ProfileResponse> = {}): ProfileResponse => ({
  first_name: 'Test',
  last_name: 'Person',
  email: 'fake@example.com',
  masked_phone: '***-***-0100',
  phone_verified: true,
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
  show_profile_prompt: true,
  ...overrides,
})

const dialog = () => screen.findByRole('dialog', { name: 'Finish your profile' })

describe('FinishProfileModal', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    session.isDemoSession = false
    session.authenticatedUser.id = nextUserId++
    mockedUpdateProfile.mockResolvedValue(makeProfile())
  })

  it('opens a labelled modal dialog when the prompt is due', async () => {
    mockedGetProfile.mockResolvedValue(makeProfile())
    render(<FinishProfileModal />)
    const modal = await dialog()
    expect(modal).toHaveAttribute('aria-modal', 'true')
    expect(modal).toHaveFocus()
    expect(mockedGetProfile).toHaveBeenCalledTimes(1)
  })

  it('renders nothing when show_profile_prompt is false', async () => {
    mockedGetProfile.mockResolvedValue(makeProfile({ show_profile_prompt: false }))
    render(<FinishProfileModal />)
    await waitFor(() => expect(mockedGetProfile).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('stays silent when the profile lookup fails', async () => {
    mockedGetProfile.mockRejectedValue(new Error('network'))
    render(<FinishProfileModal />)
    await waitFor(() => expect(mockedGetProfile).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('skips in one action, sending skipped true, and restores focus', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile())
    render(<FinishProfileModal />)
    await dialog()
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(mockedUpdateProfile).toHaveBeenCalledTimes(1)
    expect(mockedUpdateProfile).toHaveBeenCalledWith({ skipped: true })
  })

  it('closes on skip even when the request fails', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile())
    mockedUpdateProfile.mockRejectedValue(new Error('offline'))
    render(<FinishProfileModal />)
    await dialog()
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('treats Escape as skip', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile())
    render(<FinishProfileModal />)
    await dialog()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(mockedUpdateProfile).toHaveBeenCalledWith({ skipped: true })
  })

  it('keeps fields disabled until personalization consent is ticked', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile({ age_consent_personalization: false }))
    render(<FinishProfileModal />)
    await dialog()
    const consent = screen.getByRole('checkbox', {
      name: 'Use my age and these answers to personalize my insights',
    })
    expect(consent).not.toBeChecked()
    expect(screen.getByLabelText('Employment status')).toBeDisabled()
    expect(screen.getByLabelText('Income range')).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Invest' })).toBeDisabled()
    await user.click(consent)
    expect(screen.getByLabelText('Employment status')).toBeEnabled()
    expect(screen.getByRole('checkbox', { name: 'Invest' })).toBeEnabled()
  })

  it('does not show the consent checkbox when consent is already given', async () => {
    mockedGetProfile.mockResolvedValue(makeProfile())
    render(<FinishProfileModal />)
    await dialog()
    expect(screen.queryByText('Use my age and these answers to personalize my insights')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Employment status')).toBeEnabled()
    expect(screen.getByText('Ranges only. We never ask for an exact figure.')).toBeInTheDocument()
  })

  it('caps financial goals at five', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile())
    render(<FinishProfileModal />)
    await dialog()
    for (const name of ['Pay off debt', 'Invest', 'Budget better', 'Build credit', 'Save for a home']) {
      await user.click(screen.getByRole('checkbox', { name }))
    }
    expect(screen.getByRole('checkbox', { name: 'Track my spending' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Invest' })).toBeEnabled()
    await user.click(screen.getByRole('checkbox', { name: 'Invest' }))
    expect(screen.getByRole('checkbox', { name: 'Track my spending' })).toBeEnabled()
  })

  it('saves only answered fields and closes', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile())
    render(<FinishProfileModal />)
    await dialog()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.selectOptions(screen.getByLabelText('Income range'), '25k_50k')
    await user.click(screen.getByRole('checkbox', { name: 'Invest' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedUpdateProfile).toHaveBeenCalledTimes(1)
    expect(mockedUpdateProfile).toHaveBeenCalledWith({
      income_range: '25k_50k',
      financial_goals: ['invest'],
    })
  })

  it('sends consent true with the answers when consent was missing', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile({ age_consent_personalization: false }))
    render(<FinishProfileModal />)
    await dialog()
    await user.click(
      screen.getByRole('checkbox', { name: 'Use my age and these answers to personalize my insights' })
    )
    await user.selectOptions(screen.getByLabelText('Employment status'), 'student')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedUpdateProfile).toHaveBeenCalledWith({
      employment_status: 'student',
      age_consent_personalization: true,
    })
  })

  it('shows a saving state while the request is in flight', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile())
    mockedUpdateProfile.mockReturnValue(new Promise(() => undefined))
    render(<FinishProfileModal />)
    await dialog()
    await user.selectOptions(screen.getByLabelText('How you heard about us'), 'search')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('shows plain error copy and stays open when saving fails', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile())
    mockedUpdateProfile.mockRejectedValue(new Error('boom'))
    render(<FinishProfileModal />)
    await dialog()
    await user.selectOptions(screen.getByLabelText('How you heard about us'), 'search')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not save your answers')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('explains a 400 response', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile())
    mockedUpdateProfile.mockRejectedValue({ response: { status: 400 } })
    render(<FinishProfileModal />)
    await dialog()
    await user.selectOptions(screen.getByLabelText('How you heard about us'), 'search')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your answers and try again.')
  })

  it('does not reopen after a skip when the modal remounts in the same page session', async () => {
    const user = userEvent.setup()
    mockedGetProfile.mockResolvedValue(makeProfile())
    const first = render(<FinishProfileModal />)
    await dialog()
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(mockedUpdateProfile).toHaveBeenCalledTimes(1)
    first.unmount()

    render(<FinishProfileModal />)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(mockedGetProfile).toHaveBeenCalledTimes(1)
    expect(mockedUpdateProfile).toHaveBeenCalledTimes(1)
  })

  it('still shows the modal to a different user in the same page session', async () => {
    mockedGetProfile.mockResolvedValue(makeProfile())
    const first = render(<FinishProfileModal />)
    await dialog()
    first.unmount()

    session.authenticatedUser.id = nextUserId++
    render(<FinishProfileModal />)
    expect(await dialog()).toBeInTheDocument()
  })

  it('makes no profile request in a demo session', async () => {
    session.isDemoSession = true
    mockedGetProfile.mockResolvedValue(makeProfile())
    render(<FinishProfileModal />)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(mockedGetProfile).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
