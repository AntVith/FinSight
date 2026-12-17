import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { makeInsight, makeTransaction } from '../../test/fixtures'
import { LandingProductPreviewRibbon } from './LandingPreview'

describe('LandingProductPreviewRibbon', () => {
  it('renders summary, charts and the lazily loaded insight card', async () => {
    render(
      <LandingProductPreviewRibbon
        previewTransactions={[makeTransaction({ Amount: 30 }), makeTransaction({ Amount: -100, CategoryPrimary: 'INCOME' })]}
        previewInsightEnvelope={makeInsight()}
      />
    )
    expect(screen.getByText('Forecasted KPI tiles')).toBeInTheDocument()
    expect(screen.getByText('Spending by Category')).toBeInTheDocument()
    expect(screen.getByText('Top merchants')).toBeInTheDocument()
    expect(screen.getByText('Money flow')).toBeInTheDocument()
    expect(await screen.findByText('Fake summary of spending.')).toBeInTheDocument()
  })

  it('omits the spending chart when nothing is spendable', async () => {
    render(
      <LandingProductPreviewRibbon
        previewTransactions={[makeTransaction({ Amount: -100, CategoryPrimary: 'INCOME' })]}
        previewInsightEnvelope={makeInsight()}
      />
    )
    expect(screen.queryByText('Spending by Category')).not.toBeInTheDocument()
    expect(await screen.findByText('Fake summary of spending.')).toBeInTheDocument()
  })
})
