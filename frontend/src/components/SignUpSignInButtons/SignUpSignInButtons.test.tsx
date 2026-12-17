import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { SignUpSignInButtons } from './SignUpSignInButtons'

const renderInRouter = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('SignUpSignInButtons', () => {
  it('renders links when destinations are provided', () => {
    renderInRouter(
      <SignUpSignInButtons primaryLabel="Get started" primaryTo="/register" secondaryTo="/login" stretchOnNarrow />
    )
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveClass('w-full')
  })

  it('renders buttons that call their handlers, preferring handlers over destinations', async () => {
    const onPrimary = vi.fn()
    const onSecondary = vi.fn()
    const user = userEvent.setup()
    renderInRouter(
      <SignUpSignInButtons
        primaryLabel="Try demo"
        secondaryLabel="Log in"
        primaryTo="/register"
        secondaryTo="/login"
        onPrimaryClick={onPrimary}
        onSecondaryClick={onSecondary}
        showPrimaryChevron={false}
      />
    )
    await user.click(screen.getByRole('button', { name: 'Try demo' }))
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(onPrimary).toHaveBeenCalledTimes(1)
    expect(onSecondary).toHaveBeenCalledTimes(1)
  })

  it('disables buttons', () => {
    renderInRouter(<SignUpSignInButtons primaryLabel="Go" disabled />)
    expect(screen.getByRole('button', { name: 'Go' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled()
  })
})
