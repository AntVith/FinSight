import type { Account, Insight, LinkedItem, Transaction } from '../types'

export const makeTransaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  ID: 1,
  ItemID: 1,
  UserID: 1,
  PlaidTransactionID: 'fake-txn-1',
  Amount: 25,
  Date: '2025-03-04',
  Name: 'Test Merchant',
  MerchantName: 'Test Merchant',
  CategoryPrimary: 'FOOD_AND_DRINK',
  CategoryDetailed: 'FOOD_AND_DRINK_RESTAURANT',
  Pending: false,
  AccountID: 1,
  ...overrides,
})

export const makeAccount = (overrides: Partial<Account> = {}): Account => ({
  id: 1,
  item_id: 1,
  institution_name: 'Test Bank',
  name: 'Test Checking',
  official_name: 'Test Checking Account',
  type: 'depository',
  subtype: 'checking',
  mask: '0000',
  balance_current: 100,
  balance_available: 90,
  iso_currency_code: 'USD',
  ...overrides,
})

export const makeItem = (overrides: Partial<LinkedItem> = {}): LinkedItem => ({
  id: 1,
  institution_name: 'Test Bank',
  linked_at: '2025-03-01T00:00:00Z',
  ...overrides,
})

export const makeInsight = (overrides: Partial<Insight> = {}): Insight => ({
  ID: 1,
  UserID: 1,
  Summary: 'Fake summary of spending.',
  TopCategories: [{ category: 'FOOD_AND_DRINK', total_amount: 100, count: 4 }],
  Anomalies: [{ transaction_id: 'fake-txn-1', name: 'Test Merchant', amount: 500, reason: 'Unusually large' }],
  Recommendations: ['Cook at home more often'],
  CreatedAt: '2025-03-04T00:00:00Z',
  UpdatedAt: '2025-03-04T00:00:00Z',
  ...overrides,
})
