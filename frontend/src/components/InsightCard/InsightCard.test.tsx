import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { makeInsight } from '../../test/fixtures'
import { InsightCard } from './InsightCard'

describe('InsightCard', () => {
  it('renders summary, categories, recommendations and anomalies', () => {
    render(<InsightCard insight={makeInsight()} />)
    expect(screen.getByText('Fake summary of spending.')).toBeInTheDocument()
    expect(screen.getByText('Food And Drink')).toBeInTheDocument()
    expect(screen.getByText('$100.00')).toBeInTheDocument()
    expect(screen.getByText('4 transactions')).toBeInTheDocument()
    expect(screen.getByText('Cook at home more often')).toBeInTheDocument()
    expect(screen.getByText('Unusually large')).toBeInTheDocument()
    expect(screen.getByText('$500.00')).toBeInTheDocument()
    expect(screen.getByText(/Updated/)).toBeInTheDocument()
  })

  it('hides empty sections', () => {
    render(<InsightCard insight={makeInsight({ TopCategories: [], Recommendations: [], Anomalies: [] })} />)
    expect(screen.queryByText('Top spending categories')).not.toBeInTheDocument()
    expect(screen.queryByText('Recommendations')).not.toBeInTheDocument()
    expect(screen.queryByText('Anomalies')).not.toBeInTheDocument()
  })

  it('only allows https and root-relative links, opening them safely', () => {
    const summary = [
      '[secure](https://example.test/a)',
      '[local](/dashboard)',
      '[insecure](http://example.test/b)',
      '[protocol relative](//example.test/c)',
    ].join('\n\n')
    render(<InsightCard insight={makeInsight({ Summary: summary })} />)

    const secure = screen.getByRole('link', { name: 'secure' })
    expect(secure).toHaveAttribute('href', 'https://example.test/a')
    expect(secure).toHaveAttribute('target', '_blank')
    expect(secure).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByRole('link', { name: 'local' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByText('insecure')).not.toHaveAttribute('href', 'http://example.test/b')
    expect(screen.getByText('protocol relative')).not.toHaveAttribute('href', '//example.test/c')
  })
})
