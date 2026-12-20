import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { LEGAL_BANNER, LEGAL_LAST_UPDATED, LEGAL_VERSION } from '../content/legal'
import { Terms } from './Terms'

describe('Terms', () => {
  it('renders logged out with banner, version, and date', () => {
    render(
      <MemoryRouter>
        <Terms />
      </MemoryRouter>
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of service' })).toBeInTheDocument()
    expect(screen.getByText(LEGAL_BANNER)).toBeInTheDocument()
    expect(screen.getByText(new RegExp(`Version ${LEGAL_VERSION}`))).toBeInTheDocument()
    expect(screen.getByText(new RegExp(LEGAL_LAST_UPDATED))).toBeInTheDocument()
    expect(LEGAL_VERSION).toBe('v1-sandbox')
  })
})
