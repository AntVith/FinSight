import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { InsightRegionalSkeletonFence } from './InsightSkeleton'

describe('InsightRegionalSkeletonFence', () => {
  it('announces a busy status with the default label', () => {
    render(<InsightRegionalSkeletonFence />)
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByText('Refreshing AI insights…')).toBeInTheDocument()
  })

  it('accepts a custom label', () => {
    render(<InsightRegionalSkeletonFence supportingStatusLabel="Waiting on the model" />)
    expect(screen.getByText('Waiting on the model')).toBeInTheDocument()
  })
})
