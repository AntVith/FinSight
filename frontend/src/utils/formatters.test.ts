import { describe, expect, it } from 'vitest'

import {
  formatCategoryName,
  formatCurrency,
  formatDate,
  formatDisplayedCalendarDateMedium,
} from './formatters'

describe('formatCurrency', () => {
  it('formats positive amounts as USD', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50')
  })

  it('renders the absolute value of negative amounts', () => {
    expect(formatCurrency(-42)).toBe('$42.00')
  })
})

describe('formatCategoryName', () => {
  it('title-cases Plaid category strings', () => {
    expect(formatCategoryName('FOOD_AND_DRINK')).toBe('Food And Drink')
  })

  it('handles a single word', () => {
    expect(formatCategoryName('INCOME')).toBe('Income')
  })
})

describe('formatDate', () => {
  it('formats a local date as mm/dd/yyyy', () => {
    expect(formatDate('2025-03-04T12:00:00')).toBe('03/04/2025')
  })
})

describe('formatDisplayedCalendarDateMedium', () => {
  it('returns a long-form date for valid input', () => {
    const rendered = formatDisplayedCalendarDateMedium('2025-03-04T12:00:00')
    expect(rendered).toContain('2025')
    expect(rendered).toContain('4')
  })

  it('falls back to the first ten characters for invalid input', () => {
    expect(formatDisplayedCalendarDateMedium('not-a-date-at-all')).toBe('not-a-date')
  })
})
