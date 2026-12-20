import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ProfileResponse } from '../types'
import { AccountPrivacy } from './AccountPrivacy'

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
  phone: null,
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

describe('AccountPrivacy', () => {
  beforeEach(() => {
    getProfile.mockReset()
    updateProfile.mockReset()
    isDemoSession = false
  })

  it('shows loading, then the stored toggle values', async () => {
    getProfile.mockResolvedValue(baseProfile)
    render(<MemoryRouter><AccountPrivacy /></MemoryRouter>)
    expect(screen.getByText('Loading your privacy settings…')).toBeInTheDocument()
    expect(await screen.findByLabelText('Personalized insights')).toBeChecked()
    expect(screen.getByLabelText('Product emails')).not.toBeChecked()
  })

  it('shows the terms version and legal links', async () => {
    getProfile.mockResolvedValue(baseProfile)
    render(<MemoryRouter><AccountPrivacy /></MemoryRouter>)
    expect(await screen.findByText(/Terms version accepted: v1-sandbox/)).toBeInTheDocument()
    expect(screen.getByText(/acceptance date is not shown/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Terms of service' })).toHaveAttribute('href', '/terms')
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy')
  })

  it('shows a load error with retry', async () => {
    getProfile.mockRejectedValueOnce(new Error('boom'))
    const user = userEvent.setup()
    render(<MemoryRouter><AccountPrivacy /></MemoryRouter>)
    expect(await screen.findByText('We could not load your privacy settings.')).toBeInTheDocument()
    getProfile.mockResolvedValue(baseProfile)
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByLabelText('Product emails')).toBeInTheDocument()
  })

  it('sends only the marketing flag', async () => {
    getProfile.mockResolvedValue(baseProfile)
    updateProfile.mockResolvedValue({ ...baseProfile, marketing_consent: true })
    const user = userEvent.setup()
    render(<MemoryRouter><AccountPrivacy /></MemoryRouter>)
    await user.click(await screen.findByLabelText('Product emails'))
    await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({ marketing_consent: true }))
    expect(screen.getByLabelText('Product emails')).toBeChecked()
  })

  it('rolls back and shows an error when the save fails', async () => {
    getProfile.mockResolvedValue(baseProfile)
    updateProfile.mockRejectedValue(new Error('nope'))
    const user = userEvent.setup()
    render(<MemoryRouter><AccountPrivacy /></MemoryRouter>)
    await user.click(await screen.findByLabelText('Product emails'))
    expect(await screen.findByText('We could not save that change. It has been reverted.')).toBeInTheDocument()
    expect(screen.getByLabelText('Product emails')).not.toBeChecked()
  })

  it('warns before turning personalization off and sends only that flag after confirming', async () => {
    getProfile.mockResolvedValue(baseProfile)
    updateProfile.mockResolvedValue({ ...baseProfile, age_consent_personalization: false, employment_status: null })
    const user = userEvent.setup()
    render(<MemoryRouter><AccountPrivacy /></MemoryRouter>)
    await user.click(await screen.findByLabelText('Personalized insights'))
    expect(screen.getByText('Turning this off deletes your saved profile answers.')).toBeInTheDocument()
    expect(updateProfile).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Turn off and delete answers' }))
    await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({ age_consent_personalization: false }))
    expect(screen.getByLabelText('Personalized insights')).not.toBeChecked()
  })

  it('keeps personalization on when the warning is cancelled', async () => {
    getProfile.mockResolvedValue(baseProfile)
    const user = userEvent.setup()
    render(<MemoryRouter><AccountPrivacy /></MemoryRouter>)
    await user.click(await screen.findByLabelText('Personalized insights'))
    await user.click(screen.getByRole('button', { name: 'Keep on' }))
    expect(updateProfile).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Personalized insights')).toBeChecked()
  })

  it('turns personalization on without a warning', async () => {
    getProfile.mockResolvedValue({ ...baseProfile, age_consent_personalization: false })
    updateProfile.mockResolvedValue(baseProfile)
    const user = userEvent.setup()
    render(<MemoryRouter><AccountPrivacy /></MemoryRouter>)
    await user.click(await screen.findByLabelText('Personalized insights'))
    await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({ age_consent_personalization: true }))
  })

  it('disables controls for the demo session and issues no PUT', async () => {
    isDemoSession = true
    getProfile.mockResolvedValue(baseProfile)
    render(<MemoryRouter><AccountPrivacy /></MemoryRouter>)
    expect(await screen.findByText('The demo account is read-only.')).toBeInTheDocument()
    expect(screen.getByLabelText('Personalized insights')).toBeDisabled()
    expect(screen.getByLabelText('Product emails')).toBeDisabled()
    expect(updateProfile).not.toHaveBeenCalled()
  })
})
