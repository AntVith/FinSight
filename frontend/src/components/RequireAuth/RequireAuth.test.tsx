import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AuthenticatedUserSnippet } from '../../types'
import { RequireAuthenticatedRouteBoundary } from './RequireAuth'

const sessionState = vi.hoisted(() => ({
  sessionBootstrapFinished: true,
  authenticatedUser: null as AuthenticatedUserSnippet | null,
}))

// The real AuthProvider is out of scope; the guard is exercised against a stubbed session.
vi.mock('../../context/AuthContext', () => ({
  useAuthenticatedSession: () => sessionState,
}))

const LocationProbe = () => {
  const location = useLocation()
  return <p>{`at ${location.pathname}${location.search}`}</p>
}

const renderGuard = () =>
  render(
    <MemoryRouter initialEntries={['/connect?step=2']}>
      <Routes>
        <Route
          path="/connect"
          element={
            <RequireAuthenticatedRouteBoundary>
              <p>secret page</p>
            </RequireAuthenticatedRouteBoundary>
          }
        />
        <Route path="/login" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>
  )

describe('RequireAuthenticatedRouteBoundary', () => {
  beforeEach(() => {
    sessionState.sessionBootstrapFinished = true
    sessionState.authenticatedUser = null
  })

  it('shows a loading state until the session bootstrap finishes', () => {
    sessionState.sessionBootstrapFinished = false
    renderGuard()
    expect(screen.getByRole('status', { name: 'Restoring authenticated session' })).toBeInTheDocument()
    expect(screen.queryByText('secret page')).not.toBeInTheDocument()
  })

  it('redirects signed-out visitors to login with a return path', () => {
    renderGuard()
    expect(screen.getByText('at /login?returnTo=%2Fconnect%3Fstep%3D2')).toBeInTheDocument()
  })

  it('renders children for signed-in users', () => {
    sessionState.authenticatedUser = { id: 1, email: 'person@example.test' }
    renderGuard()
    expect(screen.getByText('secret page')).toBeInTheDocument()
  })
})
