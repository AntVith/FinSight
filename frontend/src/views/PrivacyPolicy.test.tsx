import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import {
  DATA_REQUEST_CONTACT,
  LEGAL_BANNER,
  LEGAL_LAST_UPDATED,
  LEGAL_VERSION,
} from '../content/legal'
import { PrivacyPolicy } from './PrivacyPolicy'

describe('PrivacyPolicy', () => {
  it('renders logged out with banner, version, date, and data request text', () => {
    render(
      <MemoryRouter>
        <PrivacyPolicy />
      </MemoryRouter>
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeInTheDocument()
    expect(screen.getByText(LEGAL_BANNER)).toBeInTheDocument()
    expect(screen.getByText(new RegExp(`Version ${LEGAL_VERSION}`))).toBeInTheDocument()
    expect(screen.getByText(new RegExp(LEGAL_LAST_UPDATED))).toBeInTheDocument()
    expect(
      screen.getByText('Data requests are not available in this demo; no real personal data is held.')
    ).toBeInTheDocument()
    expect(DATA_REQUEST_CONTACT).toContain('not available')
  })
})
