import { describe, expect, it } from 'vitest'

import {
  buildAccounts,
  buildAuthEnvelope,
  buildBudgetSummary,
  buildLearnProgress,
  buildScenarioData,
  buildTransactionLedger,
  resolveApiCall,
} from '../../e2e-visual/fixtures.mjs'

describe('visual harness fixtures', () => {
  it('covers four account types with typed balances', () => {
    const accounts = buildAccounts()
    expect(new Set(accounts.map((account) => account.type))).toEqual(
      new Set(['depository', 'credit', 'investment', 'loan'])
    )
    for (const account of accounts) {
      expect(typeof account.id).toBe('number')
      expect(typeof account.balance_current).toBe('number')
      expect(typeof account.mask).toBe('string')
    }
  })

  it('builds a roughly six month ledger with positive outflows and legacy rows', () => {
    const ledger = buildTransactionLedger()
    const months = new Set(ledger.map((transaction) => transaction.Date.slice(0, 7)))
    expect(months.size).toBeGreaterThanOrEqual(6)
    expect(ledger.some((transaction) => transaction.AccountID === null)).toBe(true)
    const payroll = ledger.find((transaction) => transaction.CategoryPrimary === 'INCOME')
    const rent = ledger.find((transaction) => transaction.CategoryDetailed === 'RENT_AND_UTILITIES_RENT')
    expect(payroll?.Amount).toBeLessThan(0)
    expect(rent?.Amount).toBeGreaterThan(0)
    for (const transaction of ledger) {
      expect(typeof transaction.Pending).toBe('boolean')
      expect(transaction.Date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('has one ok, one warning and one over budget line', () => {
    const statuses = buildBudgetSummary().budgets.map((line) => line.status).sort()
    expect(statuses).toEqual(['ok', 'over', 'warning'])
    const food = buildBudgetSummary().budgets.find((line) => line.category_primary === 'FOOD_AND_DRINK')
    const ledgerFood = buildTransactionLedger()
      .filter((row) => row.Date.startsWith('2026-06') && row.CategoryPrimary === 'FOOD_AND_DRINK')
      .reduce((sum, row) => sum + row.Amount, 0)
    expect(food?.spent).toBeCloseTo(ledgerFood, 2)
  })

  it('routes every app endpoint and returns null for unknown paths', () => {
    const data = buildScenarioData()
    expect(buildAuthEnvelope().user.email).toBe('user@example.test')
    expect(resolveApiCall(data, 'GET', '/api/accounts')?.status).toBe(200)
    expect(resolveApiCall(data, 'GET', '/api/insights/trends')?.status).toBe(200)
    expect(resolveApiCall(data, 'GET', '/api/nope')).toBeNull()
  })

  it('applies error, rate limit and empty overrides', () => {
    expect(resolveApiCall(buildScenarioData({ errors: { '/api/accounts': 500 } }), 'GET', '/api/accounts')?.status).toBe(500)
    expect(resolveApiCall(buildScenarioData({ rateLimitSync: true }), 'POST', '/api/transactions/sync')?.status).toBe(429)
    expect(buildScenarioData({ empty: true }).accounts).toEqual([])
  })

  it('mocks the learn endpoints', () => {
    const data = buildScenarioData({ learn: buildLearnProgress(['debit-vs-credit'], { has_children: true }) })
    const progress = resolveApiCall(data, 'GET', '/api/learn/progress')
    expect(progress?.status).toBe(200)
    expect(progress?.body).toEqual({
      completed: [{ lesson_id: 'debit-vs-credit', completed_at: expect.any(String) }],
      profile: { monthly_income_band: null, has_children: true, has_student_loans: null },
    })
    expect(resolveApiCall(data, 'PUT', '/api/learn/progress/account-types')?.status).toBe(200)
    expect(resolveApiCall(data, 'PUT', '/api/learn/profile')?.status).toBe(200)
    expect(resolveApiCall(data, 'DELETE', '/api/learn/progress')?.status).toBe(204)
    expect(resolveApiCall(data, 'DELETE', '/api/learn/profile')?.status).toBe(204)
    expect(resolveApiCall(data, 'DELETE', '/api/learn/progress/x')).toBeNull()
  })
})
