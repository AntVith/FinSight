import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LinkButton } from './LinkButton'

const hookState = vi.hoisted(() => ({
  isReady: true,
  isLoading: false,
  error: null as string | null,
  open: vi.fn(),
}))

// The Plaid hook is out of scope for tests; the button is exercised against a stubbed hook result.
vi.mock('../../hooks/usePlaidLink', () => ({
  usePlaidLinkHook: () => hookState,
}))

describe('LinkButton', () => {
  beforeEach(() => {
    hookState.isReady = true
    hookState.isLoading = false
    hookState.error = null
    hookState.open.mockReset()
  })

  it('opens the link flow when ready', async () => {
    const user = userEvent.setup()
    render(<LinkButton onSuccess={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Connect Your Bank' }))
    expect(hookState.open).toHaveBeenCalledTimes(1)
  })

  it('is disabled while loading and shows progress', () => {
    hookState.isLoading = true
    render(<LinkButton onSuccess={vi.fn()} />)
    expect(screen.getByRole('button', { name: /Initializing/ })).toBeDisabled()
  })

  it('is disabled until the link token is ready', () => {
    hookState.isReady = false
    render(<LinkButton onSuccess={vi.fn()} />)
    expect(screen.getByRole('button')).toBeDisabled()
  })

  it('shows hook errors', () => {
    hookState.error = 'Could not start linking'
    render(<LinkButton onSuccess={vi.fn()} />)
    expect(screen.getByText('Could not start linking')).toBeInTheDocument()
  })

  it('is disabled for demo sessions and hides errors', () => {
    hookState.error = 'Could not start linking'
    render(<LinkButton onSuccess={vi.fn()} disabled />)
    expect(screen.getByRole('button')).toBeDisabled()
    expect(screen.getByRole('button')).toHaveAttribute('title', 'Bank linking is disabled for the shared demo account')
    expect(screen.queryByText('Could not start linking')).not.toBeInTheDocument()
  })
})
