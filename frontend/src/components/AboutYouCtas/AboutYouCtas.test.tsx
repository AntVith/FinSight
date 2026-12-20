import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { LearnContext } from '../../context/LearnContext'
import type { LearnProfile } from '../../types'
import { makeLearnValue } from '../../test/learn'
import { AboutYouCtas } from './AboutYouCtas'

const renderCtas = (profile: Partial<LearnProfile> = {}) => {
  const value = makeLearnValue({
    profile: { monthly_income_band: null, has_children: null, has_student_loans: null, ...profile },
  })
  render(
    <LearnContext.Provider value={value}>
      <AboutYouCtas />
    </LearnContext.Provider>,
  )
  return value
}

describe('AboutYouCtas', () => {
  it('shows all three unanswered prompts', () => {
    renderCtas()
    expect(screen.getByText('Add your income to get the most out of Learn')).toBeInTheDocument()
    expect(screen.getByText('Do you have children?')).toBeInTheDocument()
    expect(screen.getByText('Do you have student loans?')).toBeInTheDocument()
  })

  it('uses the card container style', () => {
    renderCtas()
    expect(screen.getByRole('region', { name: 'About you' })).toHaveClass('rounded-xl', 'shadow-sm', 'p-5')
  })

  it('saves an income band through the context', async () => {
    const user = userEvent.setup()
    const value = renderCtas()
    await user.selectOptions(screen.getByLabelText('Monthly income range'), '4k_6k')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(value.updateProfile).toHaveBeenCalledWith({ monthly_income_band: '4k_6k' })
  })

  it('saves a yes answer for children', async () => {
    const user = userEvent.setup()
    const value = renderCtas()
    const row = screen.getByText('Do you have children?').closest('li') as HTMLElement
    await user.click(row.querySelectorAll('button')[0])
    expect(value.updateProfile).toHaveBeenCalledWith({ has_children: true })
  })

  it('shows answers with Edit and Remove, and removing clears only that field', async () => {
    const user = userEvent.setup()
    const value = renderCtas({ has_children: false, monthly_income_band: '2k_4k' })
    expect(screen.getByText('$2,000 to $4,000')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(2)
    await user.click(screen.getAllByRole('button', { name: 'Remove' })[1])
    expect(value.updateProfile).toHaveBeenCalledWith({ has_children: null })
  })

  it('edit reopens the prompt', async () => {
    const user = userEvent.setup()
    renderCtas({ has_children: true })
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const row = screen.getByText('Do you have children?').closest('li') as HTMLElement
    expect(within(row).getByRole('button', { name: 'Yes' })).toBeInTheDocument()
  })

  it('lets a prompt be skipped without saving', async () => {
    const user = userEvent.setup()
    const value = renderCtas()
    await user.click(screen.getAllByRole('button', { name: 'Skip for now' })[1])
    expect(screen.queryByText('Do you have children?')).not.toBeInTheDocument()
    expect(value.updateProfile).not.toHaveBeenCalled()
  })

  it('keeps the about-you anchor and lets questions be reopened after skipping all', async () => {
    const user = userEvent.setup()
    renderCtas()
    for (let remaining = 3; remaining > 0; remaining -= 1) {
      await user.click(screen.getAllByRole('button', { name: 'Skip for now' })[0])
    }
    expect(screen.queryByText('Do you have children?')).not.toBeInTheDocument()
    expect(document.getElementById('about-you')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: /About you: answer optional questions/ }))
    expect(screen.getByText('Do you have children?')).toBeInTheDocument()
  })
})
