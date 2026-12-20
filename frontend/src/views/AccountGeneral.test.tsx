import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ProfileResponse } from '../types'
import { AccountGeneral } from './AccountGeneral'

const getProfile = vi.fn()
const updateProfile = vi.fn()
let isDemoSession = false

vi.mock('../api/client', () => ({
  getProfile: () => getProfile(),
  updateProfile: (payload: unknown) => updateProfile(payload),
}))
vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => ({ isDemoSession }),
}))

const baseProfile: ProfileResponse = {
  first_name: 'Pat',
  last_name: 'Tester',
  email: 'pat@example.com',
  phone: '+12125550100',
  age: 30,
  age_bracket: '25-34',
  age_consent_personalization: true,
  marketing_consent: false,
  employment_status: 'student',
  income_range: null,
  referral_source: null,
  financial_goals: [],
  profile_prompt_skip_count: 0,
  profile_completed: false,
  show_profile_prompt: false,
}

describe('AccountGeneral', () => {
  beforeEach(() => {
    getProfile.mockReset()
    updateProfile.mockReset()
    isDemoSession = false
  })

  it('shows loading, then a read-only email and age bracket only', async () => {
    getProfile.mockResolvedValue(baseProfile)
    render(<AccountGeneral />)
    expect(screen.getByText('Loading your profile…')).toBeInTheDocument()
    const email = await screen.findByLabelText('Email')
    expect(email).toHaveValue('pat@example.com')
    expect(email).toBeDisabled()
    expect(screen.getByText('25-34')).toBeInTheDocument()
    expect(screen.queryByText(/date of birth/i)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Phone number (optional)')).toHaveValue('2125550100')
  })

  it('shows an error with retry', async () => {
    getProfile.mockRejectedValueOnce(new Error('boom'))
    const user = userEvent.setup()
    render(<AccountGeneral />)
    expect(await screen.findByText('We could not load your profile.')).toBeInTheDocument()
    getProfile.mockResolvedValue(baseProfile)
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByLabelText('First name')).toHaveValue('Pat')
  })

  it('saves only the changed fields', async () => {
    getProfile.mockResolvedValue(baseProfile)
    updateProfile.mockResolvedValue({ ...baseProfile, first_name: 'Sam' })
    const user = userEvent.setup()
    render(<AccountGeneral />)
    const first = await screen.findByLabelText('First name')
    await user.clear(first)
    await user.type(first, 'Sam')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Saved.')).toBeInTheDocument()
    expect(updateProfile).toHaveBeenCalledWith({ first_name: 'Sam' })
  })

  it('sends a normalized phone and clears it with an empty string', async () => {
    getProfile.mockResolvedValue(baseProfile)
    updateProfile.mockResolvedValue(baseProfile)
    const user = userEvent.setup()
    render(<AccountGeneral />)
    const phone = await screen.findByLabelText('Phone number (optional)')
    await user.clear(phone)
    await user.type(phone, '(415) 555-0199')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({ phone: '+14155550199' }))
    await user.clear(phone)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(updateProfile).toHaveBeenLastCalledWith({ phone: '' }))
  })

  it('shows inline validation and does not call the API', async () => {
    getProfile.mockResolvedValue(baseProfile)
    const user = userEvent.setup()
    render(<AccountGeneral />)
    const phone = await screen.findByLabelText('Phone number (optional)')
    await user.clear(phone)
    await user.type(phone, '123')
    await user.clear(screen.getByLabelText('First name'))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(screen.getByText('Enter your first name.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid 10-digit phone number or leave it blank.')).toBeInTheDocument()
    expect(updateProfile).not.toHaveBeenCalled()
  })

  it('shows a save error', async () => {
    getProfile.mockResolvedValue(baseProfile)
    updateProfile.mockRejectedValue(new Error('nope'))
    const user = userEvent.setup()
    render(<AccountGeneral />)
    const last = await screen.findByLabelText('Last name')
    await user.type(last, 'x')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('We could not save your changes. Try again.')).toBeInTheDocument()
  })

  it('shows answers only while personalization is on', async () => {
    getProfile.mockResolvedValue(baseProfile)
    const { unmount } = render(<AccountGeneral />)
    expect(await screen.findByText('Student')).toBeInTheDocument()
    expect(screen.getByText(/updated from the Finish your profile prompt/)).toBeInTheDocument()
    unmount()
    getProfile.mockResolvedValue({ ...baseProfile, age_consent_personalization: false })
    render(<AccountGeneral />)
    await screen.findByLabelText('First name')
    expect(screen.queryByText('Your profile answers')).not.toBeInTheDocument()
  })

  it('is read-only for the demo session and issues no PUT', async () => {
    isDemoSession = true
    getProfile.mockResolvedValue(baseProfile)
    render(<AccountGeneral />)
    expect(await screen.findByText('The demo account is read-only, so these details cannot be changed.')).toBeInTheDocument()
    expect(screen.getByLabelText('First name')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
    expect(updateProfile).not.toHaveBeenCalled()
  })

  it('disables Save changes while the form is clean', async () => {
    getProfile.mockResolvedValue(baseProfile)
    render(<AccountGeneral />)
    await screen.findByLabelText('First name')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  })

  it('enables Save changes on a real edit and disables it again when reverted', async () => {
    getProfile.mockResolvedValue(baseProfile)
    const user = userEvent.setup()
    render(<AccountGeneral />)
    const first = await screen.findByLabelText('First name')
    await user.type(first, 'y')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()
    await user.type(first, '{Backspace}')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
    await user.type(first, '   ')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  })

  it('shows Saving while the request is in flight, then Saved and a clean form', async () => {
    getProfile.mockResolvedValue(baseProfile)
    let finishSave: (value: ProfileResponse) => void = () => {}
    updateProfile.mockReturnValue(new Promise<ProfileResponse>((resolve) => (finishSave = resolve)))
    const user = userEvent.setup()
    render(<AccountGeneral />)
    await user.type(await screen.findByLabelText('First name'), 'y')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
    finishSave({ ...baseProfile, first_name: 'Paty' })
    expect(await screen.findByText('Saved.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  })

  it('keeps the form dirty after a failed save and clears the message on the next edit', async () => {
    getProfile.mockResolvedValue(baseProfile)
    updateProfile.mockRejectedValue(new Error('nope'))
    const user = userEvent.setup()
    render(<AccountGeneral />)
    const last = await screen.findByLabelText('Last name')
    await user.type(last, 'x')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not save your changes.')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()
    await user.type(last, 'y')
    expect(screen.queryByText('We could not save your changes. Try again.')).not.toBeInTheDocument()
  })
})
