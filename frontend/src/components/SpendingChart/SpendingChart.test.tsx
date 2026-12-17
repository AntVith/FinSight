import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { CategorySummary } from '../../types'
import { SpendingChart } from './SpendingChart'

const buildCategories = (count: number): CategorySummary[] =>
  Array.from({ length: count }, (_, index) => ({
    category: `CATEGORY_${index + 1}`,
    total_amount: 100 - index,
    count: index + 1,
  }))

describe('SpendingChart', () => {
  it('lists each category with its amount and share', () => {
    render(
      <SpendingChart
        categories={[
          { category: 'FOOD_AND_DRINK', total_amount: 75, count: 3 },
          { category: 'TRAVEL', total_amount: 25, count: 1 },
        ]}
      />
    )
    const list = screen.getByRole('list', { name: 'Category breakdown' })
    expect(within(list).getByText('Food And Drink')).toBeInTheDocument()
    expect(within(list).getByText('$75.00')).toBeInTheDocument()
    expect(within(list).getByText('75%')).toBeInTheDocument()
    expect(within(list).getByText('25%')).toBeInTheDocument()
  })

  it('shows 0% shares when the total is zero', () => {
    render(<SpendingChart categories={[{ category: 'EMPTY', total_amount: 0, count: 0 }]} />)
    expect(screen.getByText('0%')).toBeInTheDocument()
  })

  it('generates extra colours beyond the ten-colour palette', () => {
    render(<SpendingChart categories={buildCategories(14)} />)
    const list = screen.getByRole('list', { name: 'Category breakdown' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(14)
  })

  it('renders an empty chart without categories', () => {
    render(<SpendingChart categories={[]} />)
    expect(screen.getByText('Spending by Category')).toBeInTheDocument()
  })
})
