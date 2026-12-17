import { describe, expect, it } from 'vitest'

import { coerceFetchedInsightEnvelope } from './coerceInsightResponse'

describe('coerceFetchedInsightEnvelope', () => {
  it('returns null when no insights exist yet', () => {
    expect(coerceFetchedInsightEnvelope({ status: 'no insights yet' })).toBeNull()
  })

  it.each([
    ['ID', { UserID: 1, Summary: 's' }],
    ['Summary', { ID: 1, UserID: 1 }],
    ['UserID', { ID: 1, Summary: 's' }],
  ])('returns null when %s is missing', (_field, envelope) => {
    expect(coerceFetchedInsightEnvelope(envelope)).toBeNull()
  })

  it('defaults absent collections and timestamps', () => {
    expect(coerceFetchedInsightEnvelope({ ID: 1, UserID: 2, Summary: 'ok' })).toEqual({
      ID: 1,
      UserID: 2,
      Summary: 'ok',
      TopCategories: [],
      Anomalies: [],
      Recommendations: [],
      CreatedAt: '',
      UpdatedAt: '',
    })
  })

  it('passes populated fields through', () => {
    const insight = coerceFetchedInsightEnvelope({
      ID: 1,
      UserID: 2,
      Summary: 'ok',
      TopCategories: [{ category: 'FOOD', total_amount: 5, count: 1 }],
      Anomalies: [{ transaction_id: 't', name: 'n', amount: 1, reason: 'r' }],
      Recommendations: ['save'],
      CreatedAt: 'c',
      UpdatedAt: 'u',
    })
    expect(insight?.TopCategories).toHaveLength(1)
    expect(insight?.Anomalies).toHaveLength(1)
    expect(insight?.Recommendations).toEqual(['save'])
    expect(insight?.CreatedAt).toBe('c')
  })
})
