import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PhoneCodeStep } from './PhoneCodeStep'
import { WRONG_CODE_MESSAGE } from './phoneCodeCopy'

interface RenderOptions {
  loading?: boolean
  errorMessage?: string | null
  onSubmit?: (code: string) => Promise<void>
  onResend?: () => Promise<number | void>
}

const renderStep = ({
  loading = false,
  errorMessage = null,
  onSubmit = vi.fn().mockResolvedValue(undefined),
  onResend = vi.fn().mockResolvedValue(30),
}: RenderOptions = {}) => {
  render(
    <PhoneCodeStep
      maskedPhone="(•••) •••-0142"
      resendCooldownSeconds={30}
      loading={loading}
      errorMessage={errorMessage}
      onSubmit={onSubmit}
      onResend={onResend}
    />
  )
  return { onSubmit, onResend }
}

describe('PhoneCodeStep', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('offers a one-time-code numeric input and shows only the masked phone', () => {
    renderStep()
    const codeInput = screen.getByLabelText('Verification code')
    expect(codeInput).toHaveAttribute('autocomplete', 'one-time-code')
    expect(codeInput).toHaveAttribute('inputmode', 'numeric')
    expect(screen.getByText('(•••) •••-0142')).toBeInTheDocument()
    expect(screen.queryByText(/212555/)).not.toBeInTheDocument()
  })

  it('disables resend with a visible countdown, then enables it', () => {
    renderStep()
    expect(screen.getByRole('button', { name: 'Resend code' })).toBeDisabled()
    expect(screen.getByText('Resend available in 30s')).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(screen.getByText('Resend available in 20s')).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(20_000)
    })
    expect(screen.getByRole('button', { name: 'Resend code' })).toBeEnabled()
    expect(screen.queryByText(/Resend available/)).not.toBeInTheDocument()
  })

  it('restarts the countdown after a resend', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const { onResend } = renderStep()
    act(() => {
      vi.advanceTimersByTime(30_000)
    })
    await user.click(screen.getByRole('button', { name: 'Resend code' }))
    expect(onResend).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Resend available in 30s')).toBeInTheDocument()
  })

  it('submits only a full six-digit code and strips non-digits', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const { onSubmit } = renderStep()
    const submit = screen.getByRole('button', { name: 'Verify' })
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('Verification code'), '12a34')
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('Verification code'), '56')
    await user.click(submit)
    expect(onSubmit).toHaveBeenCalledWith('123456')
  })

  it('shows loading and error states', () => {
    renderStep({ loading: true, errorMessage: WRONG_CODE_MESSAGE })
    expect(screen.getByRole('button', { name: 'Verifying…' })).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent(WRONG_CODE_MESSAGE)
  })
})
