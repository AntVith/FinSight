import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { SecuredByPlaid } from './SecuredByPlaid'

describe('SecuredByPlaid', () => {
  it('renders the badge and merges a custom class name', () => {
    const { container } = render(<SecuredByPlaid className="mt-4" />)
    expect(screen.getByLabelText('Secured by Plaid')).toBeInTheDocument()
    expect(container.firstChild).toHaveClass('mt-4')
  })

  it('renders without a class name', () => {
    const { container } = render(<SecuredByPlaid />)
    expect(container.firstChild).toHaveClass('flex', 'w-full')
  })
})
