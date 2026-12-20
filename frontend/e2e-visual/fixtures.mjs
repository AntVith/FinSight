// Fake-data builders and the mock API router for the visual harness.
// Shapes mirror src/types/index.ts and backend/openapi.yaml. Fake data only.

export const FAKE_EMAIL = 'user@example.test'
export const FAKE_USER = { id: 1, email: FAKE_EMAIL }
export const FAKE_ACCESS_TOKEN = 'fake-access-token'
export const FAKE_REFRESH_TOKEN = 'fake-refresh-token'

/** Fixed "now" used by the harness clock so months and relative dates are stable. */
export const FROZEN_NOW_ISO = '2026-06-15T12:00:00.000Z'

const pad = (value) => String(value).padStart(2, '0')
const monthKeyOf = (year, monthIndex) => {
  const shifted = new Date(Date.UTC(year, monthIndex, 1))
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}`
}

export const buildAccount = (overrides = {}) => ({
  id: 1,
  item_id: 1,
  institution_name: 'Example Bank',
  name: 'Everyday Checking',
  official_name: 'Everyday Checking Account',
  type: 'depository',
  subtype: 'checking',
  mask: '0001',
  balance_current: 4210.55,
  balance_available: 4110.55,
  iso_currency_code: 'USD',
  ...overrides,
})

/** Five accounts across four types: checking and savings, credit card, brokerage, student loan. */
export const buildAccounts = () => [
  buildAccount(),
  buildAccount({
    id: 2,
    name: 'Rainy Day Savings',
    official_name: 'High Yield Savings',
    subtype: 'savings',
    mask: '0002',
    balance_current: 12850.0,
    balance_available: 12850.0,
  }),
  buildAccount({
    id: 3,
    item_id: 2,
    institution_name: 'Sample Credit Union',
    name: 'Rewards Card',
    official_name: 'Rewards Credit Card',
    type: 'credit',
    subtype: 'credit card',
    mask: '0003',
    balance_current: 1284.32,
    balance_available: 3715.68,
  }),
  buildAccount({
    id: 4,
    item_id: 3,
    institution_name: 'Demo Brokerage',
    name: 'Index Brokerage',
    official_name: 'Individual Brokerage Account',
    type: 'investment',
    subtype: 'brokerage',
    mask: '0004',
    balance_current: 38420.9,
    balance_available: null,
  }),
  buildAccount({
    id: 5,
    item_id: 4,
    institution_name: 'Sample Loan Servicer',
    name: 'Student Loan',
    official_name: 'Student Loan',
    type: 'loan',
    subtype: 'student',
    mask: '0005',
    balance_current: 17640.0,
    balance_available: null,
  }),
]

export const buildItems = () => [
  { id: 1, institution_name: 'Example Bank', linked_at: '2026-01-05T10:00:00Z' },
  { id: 2, institution_name: 'Sample Credit Union', linked_at: '2026-01-05T10:05:00Z' },
  { id: 3, institution_name: 'Demo Brokerage', linked_at: '2026-01-05T10:10:00Z' },
  { id: 4, institution_name: 'Sample Loan Servicer', linked_at: '2026-01-05T10:15:00Z' },
]

let transactionCounter = 0
export const buildTransaction = (overrides = {}) => {
  transactionCounter += 1
  return {
    ID: transactionCounter,
    ItemID: 1,
    UserID: 1,
    PlaidTransactionID: `fake-txn-${transactionCounter}`,
    Amount: 25,
    Date: '2026-06-01',
    Name: 'Example Merchant',
    MerchantName: 'Example Merchant',
    CategoryPrimary: 'FOOD_AND_DRINK',
    CategoryDetailed: 'FOOD_AND_DRINK_RESTAURANT',
    Pending: false,
    AccountID: 1,
    ...overrides,
  }
}

/**
 * About six months of transactions ending at the month of `nowIso`.
 * Positive Amount = outflow, negative = inflow (Plaid convention).
 */
export const buildTransactionLedger = (nowIso = FROZEN_NOW_ISO) => {
  transactionCounter = 0
  const now = new Date(nowIso)
  const rows = []
  for (let back = 5; back >= 0; back -= 1) {
    const monthKey = monthKeyOf(now.getUTCFullYear(), now.getUTCMonth() - back)
    const day = (d) => `${monthKey}-${pad(d)}`
    const isCurrent = back === 0
    const add = (fields) => rows.push(buildTransaction(fields))
    add({ Amount: -2800, Date: day(1), Name: 'Acme Payroll', MerchantName: 'Acme Payroll', CategoryPrimary: 'INCOME', CategoryDetailed: 'INCOME_WAGES', AccountID: 1 })
    add({ Amount: 1450, Date: day(2), Name: 'Maple Apartments', MerchantName: 'Maple Apartments', CategoryPrimary: 'RENT_AND_UTILITIES', CategoryDetailed: 'RENT_AND_UTILITIES_RENT', AccountID: 1 })
    add({ Amount: 310 + back * 7, Date: day(4), Name: 'Fresh Market', MerchantName: 'Fresh Market', CategoryPrimary: 'FOOD_AND_DRINK', CategoryDetailed: 'FOOD_AND_DRINK_GROCERIES', AccountID: 3 })
    add({ Amount: 64.2, Date: day(8), Name: 'Corner Bistro', MerchantName: 'Corner Bistro', CategoryPrimary: 'FOOD_AND_DRINK', CategoryDetailed: 'FOOD_AND_DRINK_RESTAURANT', AccountID: 3 })
    add({ Amount: 52.4, Date: day(10), Name: 'City Transit', MerchantName: 'City Transit', CategoryPrimary: 'TRANSPORTATION', CategoryDetailed: 'TRANSPORTATION_PUBLIC_TRANSIT', AccountID: 1 })
    add({ Amount: 15.99, Date: day(12), Name: 'Streamly', MerchantName: 'Streamly', CategoryPrimary: 'ENTERTAINMENT', CategoryDetailed: 'ENTERTAINMENT_TV_AND_MOVIES', AccountID: 3 })
    add({ Amount: 215 - back * 9, Date: day(14), Name: 'Gadget Hub', MerchantName: 'Gadget Hub', CategoryPrimary: 'GENERAL_MERCHANDISE', CategoryDetailed: 'GENERAL_MERCHANDISE_ELECTRONICS', AccountID: 3 })
    add({ Amount: 185, Date: day(15), Name: 'Student Loan Payment', MerchantName: 'Sample Loan Servicer', CategoryPrimary: 'LOAN_PAYMENTS', CategoryDetailed: 'LOAN_PAYMENTS_STUDENT_LOAN', AccountID: 5, ItemID: 4 })
    add({ Amount: 500, Date: day(16), Name: 'Brokerage Deposit', MerchantName: 'Demo Brokerage', CategoryPrimary: 'TRANSFER_OUT', CategoryDetailed: 'TRANSFER_OUT_INVESTMENT_AND_RETIREMENT_FUNDS', AccountID: 4, ItemID: 3 })
    if (!isCurrent) {
      add({ Amount: 88.1, Date: day(20), Name: 'Power and Light Co', MerchantName: 'Power and Light Co', CategoryPrimary: 'RENT_AND_UTILITIES', CategoryDetailed: 'RENT_AND_UTILITIES_GAS_AND_ELECTRICITY', AccountID: 1 })
      add({ Amount: 42.75, Date: day(22), Name: 'Cinema Palace', MerchantName: 'Cinema Palace', CategoryPrimary: 'ENTERTAINMENT', CategoryDetailed: 'ENTERTAINMENT_MUSIC_AND_AUDIO', AccountID: 3 })
    }
  }
  // Legacy rows predating account tracking carry no AccountID.
  rows.push(buildTransaction({ Amount: 33.5, Date: '2026-02-11', Name: 'Legacy Cafe', MerchantName: 'Legacy Cafe', AccountID: null }))
  rows.push(buildTransaction({ Amount: 120, Date: '2026-03-03', Name: 'Legacy Hardware', MerchantName: 'Legacy Hardware', CategoryPrimary: 'HOME_IMPROVEMENT', CategoryDetailed: 'HOME_IMPROVEMENT_HARDWARE', AccountID: null }))
  rows.push(buildTransaction({ Amount: 9.99, Date: '2026-06-13', Name: 'Pending Coffee', MerchantName: 'Pending Coffee', Pending: true, AccountID: null }))
  return rows.sort((a, b) => (a.Date < b.Date ? 1 : -1))
}

const DEFAULT_BUDGET_LIMITS = { TRANSPORTATION: 200, FOOD_AND_DRINK: 600, ENTERTAINMENT: 15 }

const round2 = (value) => Math.round(value * 100) / 100

/**
 * Budgets derived from the fixture ledger so Budgets and Transactions agree.
 * Projection is linear from the day of month in FROZEN_NOW_ISO. With the
 * defaults: one ok (transport), one on pace to go over (food), one over
 * (entertainment).
 */
export const buildBudgetSummary = (month = '2026-06', limits = DEFAULT_BUDGET_LIMITS) => {
  const now = new Date(FROZEN_NOW_ISO)
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
  const spentByCategory = {}
  for (const transaction of buildTransactionLedger()) {
    if (transaction.Date.slice(0, 7) !== month || transaction.Amount <= 0) continue
    spentByCategory[transaction.CategoryPrimary] =
      (spentByCategory[transaction.CategoryPrimary] ?? 0) + transaction.Amount
  }
  const lines = Object.entries(limits).map(([category, limit]) => {
    const spent = round2(spentByCategory[category] ?? 0)
    const projected = round2((spent / now.getUTCDate()) * daysInMonth)
    return {
      category_primary: category,
      monthly_limit: limit,
      spent,
      remaining: round2(limit - spent),
      percent_used: Math.round((spent / limit) * 100),
      projected_spend: projected,
      status: spent > limit ? 'over' : projected > limit ? 'warning' : 'ok',
    }
  })
  const budgetedTotal = lines.reduce((sum, line) => sum + line.spent, 0)
  const outflowTotal = Object.values(spentByCategory).reduce((sum, value) => sum + value, 0)
  return { month, unbudgeted_spent: round2(outflowTotal - budgetedTotal), budgets: lines }
}

export const buildInsight = (overrides = {}) => ({
  ID: 1,
  UserID: 1,
  Summary:
    'Spending is steady at about **$2,600** a month. Groceries and dining are the largest flexible category, and entertainment is trending above its budget.',
  TopCategories: [
    { category: 'RENT_AND_UTILITIES', total_amount: 1538.1, count: 2 },
    { category: 'FOOD_AND_DRINK', total_amount: 374.2, count: 2 },
    { category: 'LOAN_PAYMENTS', total_amount: 185, count: 1 },
  ],
  Anomalies: [
    { transaction_id: 'fake-txn-7', name: 'Gadget Hub', amount: 215, reason: 'Larger than your usual electronics spend' },
  ],
  Recommendations: [
    'Set a weekly grocery cap to keep food spending under budget.',
    'Review streaming subscriptions; entertainment is over its limit.',
  ],
  CreatedAt: '2026-06-14T09:00:00Z',
  UpdatedAt: '2026-06-14T09:00:00Z',
  ...overrides,
})

export const buildInsightHistory = () =>
  [5, 4, 3, 2, 1].map((back, index) => {
    const monthKey = monthKeyOf(2026, 5 - back)
    return {
      id: 10 - index,
      period_start: `${monthKey}-01`,
      period_end: `${monthKey}-28`,
      summary: `Fake monthly summary for ${monthKey}: spending was in line with the prior month.`,
      created_at: `${monthKey}-28T09:00:00Z`,
    }
  })

export const buildInsightTrends = () => ({
  months: [5, 4, 3, 2, 1, 0].map((back) => {
    const categories = [
      { category_primary: 'RENT_AND_UTILITIES', total: 1538 + back * 3 },
      { category_primary: 'FOOD_AND_DRINK', total: 374 + back * 11 },
      { category_primary: 'ENTERTAINMENT', total: 58 + back * 2 },
    ]
    return {
      month: monthKeyOf(2026, 5 - back),
      categories,
      total: categories.reduce((sum, category) => sum + category.total, 0),
    }
  }),
})

/** Learn progress payload; `completedIds` become completions dated just before the frozen clock. */
export const buildLearnProgress = (completedIds = [], profile = {}) => ({
  completed: completedIds.map((lessonId, index) => ({
    lesson_id: lessonId,
    completed_at: `2026-06-${pad(10 + index)}T09:00:00Z`,
  })),
  profile: { monthly_income_band: null, has_children: null, has_student_loans: null, ...profile },
})

export const buildAuthEnvelope = () => ({
  access_token: FAKE_ACCESS_TOKEN,
  refresh_token: FAKE_REFRESH_TOKEN,
  token_type: 'Bearer',
  expires_in: 900,
  user: FAKE_USER,
})

/**
 * Builds the dataset for one scenario.
 * overrides: any dataset key, plus
 *   empty: true            no accounts, items, transactions, budgets, insight
 *   delayMs: number | {[path]: number}  response delay (all or per path)
 *   errors: {[path]: status}            respond with that error status
 *   rateLimitSync: true                 POST /api/transactions/sync answers 429
 *   learn: buildLearnProgress(...)      GET /api/learn/progress payload
 */
export const buildScenarioData = (overrides = {}) => {
  const base = overrides.empty
    ? {
        accounts: [],
        items: [],
        transactions: [],
        budgets: { month: '2026-06', unbudgeted_spent: 0, budgets: [] },
        insight: { status: 'no insights yet' },
        insightHistory: [],
        insightTrends: { months: [] },
        learn: buildLearnProgress(),
      }
    : {
        accounts: buildAccounts(),
        items: buildItems(),
        transactions: buildTransactionLedger(),
        budgets: buildBudgetSummary(),
        insight: buildInsight(),
        insightHistory: buildInsightHistory(),
        insightTrends: buildInsightTrends(),
        learn: buildLearnProgress(),
      }
  return { delayMs: 0, errors: {}, rateLimitSync: false, ...base, ...overrides }
}

const json = (status, body) => ({ status, body })

/**
 * Resolves a mock API call. Returns {status, body, delayMs} or null when the
 * path is not part of the mocked API (the harness treats null as a failure).
 */
export const resolveApiCall = (data, method, pathname, query = new URLSearchParams()) => {
  const delayMs =
    typeof data.delayMs === 'number' ? data.delayMs : (data.delayMs?.[pathname] ?? 0)
  const forcedStatus = data.errors?.[pathname]
  const withDelay = (result) => (result ? { ...result, delayMs } : null)
  if (forcedStatus) return withDelay(json(forcedStatus, { error: 'fake server error' }))

  const key = `${method} ${pathname}`
  switch (key) {
    case 'POST /api/auth/login':
    case 'POST /api/auth/register':
      return withDelay(json(key.endsWith('register') ? 201 : 200, buildAuthEnvelope()))
    case 'POST /api/auth/refresh':
      return withDelay(json(200, { access_token: FAKE_ACCESS_TOKEN, refresh_token: FAKE_REFRESH_TOKEN, token_type: 'Bearer', expires_in: 900 }))
    case 'POST /api/auth/logout':
      return withDelay({ status: 204, body: null })
    case 'GET /api/link/token':
      return withDelay(json(200, { link_token: 'link-sandbox-fake-token' }))
    case 'POST /api/link/exchange':
      return withDelay(json(200, { status: 'linked' }))
    case 'POST /api/transactions/sync':
      return withDelay(
        data.rateLimitSync
          ? json(429, { error: 'sync rate limited, try again later' })
          : json(200, { status: 'sync complete' })
      )
    case 'GET /api/transactions':
      return withDelay(json(200, data.transactions))
    case 'GET /api/accounts':
      return withDelay(json(200, data.accounts))
    case 'GET /api/items':
      return withDelay(json(200, data.items))
    case 'GET /api/insights':
      return withDelay(json(200, data.insight))
    case 'GET /api/insights/history':
      return withDelay(json(200, data.insightHistory))
    case 'GET /api/insights/trends':
      return withDelay(json(200, data.insightTrends))
    case 'GET /api/budgets':
      return withDelay(json(200, { ...data.budgets, month: query.get('month') ?? data.budgets.month }))
    case 'GET /api/profile':
      // Completed profile with no prompt so the finish-your-profile modal never covers a shot.
      return withDelay(
        json(200, {
          first_name: 'Demo',
          last_name: 'User',
          email: 'user@example.test',
          phone: null,
          age: null,
          age_bracket: null,
          age_consent_personalization: false,
          marketing_consent: false,
          employment_status: null,
          income_range: null,
          referral_source: null,
          financial_goals: [],
          profile_prompt_skip_count: 0,
          profile_completed: true,
          show_profile_prompt: false,
        })
      )
    case 'GET /api/learn/progress':
      return withDelay(json(200, data.learn))
    case 'DELETE /api/learn/progress':
    case 'DELETE /api/learn/profile':
      return withDelay({ status: 204, body: null })
    case 'PUT /api/learn/profile':
      return withDelay(json(200, data.learn.profile))
    default:
      break
  }
  const lessonMatch = pathname.match(/^\/api\/learn\/progress\/([a-z0-9][a-z0-9-]{0,63})$/)
  if (lessonMatch && method === 'PUT') {
    return withDelay(json(200, { lesson_id: lessonMatch[1], completed_at: FROZEN_NOW_ISO }))
  }
  const budgetMatch = pathname.match(/^\/api\/budgets\/([^/]+)$/)
  if (budgetMatch && method === 'PUT') {
    return withDelay(json(200, { category_primary: decodeURIComponent(budgetMatch[1]), monthly_limit: 100 }))
  }
  if (budgetMatch && method === 'DELETE') return withDelay({ status: 204, body: null })
  return null
}
