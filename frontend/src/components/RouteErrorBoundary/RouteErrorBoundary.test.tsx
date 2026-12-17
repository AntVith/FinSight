import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RouteErrorBoundary } from './RouteErrorBoundary'

const Exploder = () => {
  throw new Error('render failure')
}

describe('RouteErrorBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders children when nothing throws', () => {
    render(
      <RouteErrorBoundary>
        <p>all good</p>
      </RouteErrorBoundary>
    )
    expect(screen.getByText('all good')).toBeInTheDocument()
  })

  it('shows the fallback, logs the error, and offers reload and landing actions', async () => {
    const reload = vi.fn()
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload, assign })
    const user = userEvent.setup()

    render(
      <RouteErrorBoundary>
        <Exploder />
      </RouteErrorBoundary>
    )

    expect(screen.getByText('FinSight hit an unexpected error.')).toBeInTheDocument()
    expect(console.error).toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Reload' }))
    expect(reload).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Back to landing' }))
    expect(assign).toHaveBeenCalledWith('/')
  })
})
