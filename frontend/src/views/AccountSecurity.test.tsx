import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AccountSecurity } from './AccountSecurity'

describe('AccountSecurity', () => {
  it('states honestly that password change and global sign-out are coming', () => {
    render(<AccountSecurity />)
    expect(screen.getByRole('heading', { level: 2, name: 'Security' })).toBeInTheDocument()
    expect(screen.getByText('Password change is coming soon.')).toBeInTheDocument()
    expect(screen.getByText('Signing out of all devices is coming soon.')).toBeInTheDocument()
  })

  it('shows no dead buttons', () => {
    render(<AccountSecurity />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
