// Baseline scenarios. To add one, append an object to `baseScenarios`:
//   name        unique slug, used in the screenshot file name
//   path        route to open (see src/App.tsx)
//   data        overrides for buildScenarioData() in fixtures.mjs
//   before(page) optional hook run before navigation (route/init-script setup)
//   after(page)  optional hook run after load, before the screenshot (clicks, scrolling)
//   viewports   widths to render, default [1280, 390]
//   theme       'light' (default) or 'dark'
//   authenticated  seed fake tokens into sessionStorage, default true for /dashboard and /connect
//   expectConsoleErrors  true when the scenario forces API errors on purpose
//   allowPending  true to screenshot while mocked requests are still in flight (loading states)

import { FROZEN_NOW_ISO, buildBudgetSummary, buildTransactionLedger } from './fixtures.mjs'

const DEFAULT_VIEWPORTS = [1280, 390]

// Overview check-in baseline: a visit seven days before the frozen clock (2026-06-15).
const storeVisitBaseline = async (page) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'finsight.visit.1',
      JSON.stringify({ baseline: '2026-06-08T18:00:00.000Z', lastSeenAt: '2026-06-08T18:00:00.000Z' })
    )
  })
}

const expandOverList = async (page) => {
  await page.getByRole('button', { name: 'Show' }).click()
}

const minutesBeforeFrozenNow = (minutes) =>
  new Date(new Date(FROZEN_NOW_ISO).getTime() - minutes * 60_000).toISOString()

// Seeds the per-session and per-device sync markers the Update data control reads.
const seedSyncMarkers = (syncedMinutesAgo) => (page) =>
  page.addInitScript(
    ({ sessionStamp, deviceStamp }) => {
      sessionStorage.setItem('finsight.last_synced_at', sessionStamp)
      if (deviceStamp) localStorage.setItem('finsight_last_sync', deviceStamp)
    },
    {
      sessionStamp: minutesBeforeFrozenNow(syncedMinutesAgo),
      deviceStamp: syncedMinutesAgo < 60 ? minutesBeforeFrozenNow(syncedMinutesAgo) : null,
    }
  )

const openByName = (name) => async (page) => {
  await page.getByRole('button', { name, exact: true }).click()
  await page.waitForTimeout(200)
}

// Scrolls the page, checks the sub-header row is pinned right under the navbar, and saves a viewport-only shot.
const scrollAndExpectPinnedSubHeader = (shotName) => async (page) => {
  await page.evaluate(() => window.scrollTo(0, 900))
  await page.waitForTimeout(300)
  const geometry = await page.evaluate(() => {
    const navbarBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? -1
    const subHeaderTop = document.querySelector('[class*="sticky"][class*="top-[73px]"]')?.getBoundingClientRect().top ?? -1
    return { navbarBottom, subHeaderTop, scrollY: window.scrollY }
  })
  if (geometry.scrollY < 100 || Math.abs(geometry.navbarBottom - geometry.subHeaderTop) > 1) {
    throw new Error(`sub-header not pinned: ${JSON.stringify(geometry)}`)
  }
  await page.screenshot({ path: `e2e-visual/out/${shotName}-viewport-${page.viewportSize().width}.png` })
}

const baseScenarios = [
  { name: 'landing', path: '/' },
  { name: 'login', path: '/login' },
  { name: 'register', path: '/register' },
  { name: 'dashboard-overview', path: '/dashboard' },
  { name: 'dashboard-overview-empty', path: '/dashboard', data: { empty: true } },
  {
    name: 'dashboard-overview-errors',
    path: '/dashboard',
    expectConsoleErrors: true,
    data: {
      errors: {
        '/api/accounts': 500,
        '/api/transactions': 500,
        '/api/insights': 500,
        '/api/budgets': 500,
        '/api/insights/history': 500,
        '/api/insights/trends': 500,
      },
    },
  },
  {
    name: 'dashboard-overview-loading',
    path: '/dashboard',
    allowPending: true,
    data: { delayMs: 60000 },
  },
  { name: 'overview-returning-visit', path: '/dashboard', before: storeVisitBaseline },
  {
    name: 'overview-three-over-expanded',
    path: '/dashboard',
    before: storeVisitBaseline,
    after: expandOverList,
    data: {
      budgets: buildBudgetSummary('2026-06', { FOOD_AND_DRINK: 300, ENTERTAINMENT: 10, TRANSPORTATION: 40 }),
    },
  },
  {
    name: 'overview-pace-only',
    path: '/dashboard',
    before: storeVisitBaseline,
    data: {
      budgets: buildBudgetSummary('2026-06', { TRANSPORTATION: 200, FOOD_AND_DRINK: 450, ENTERTAINMENT: 60 }),
    },
  },
  {
    name: 'overview-no-budgets',
    path: '/dashboard',
    data: { budgets: { month: '2026-06', unbudgeted_spent: 0, budgets: [] } },
  },
  {
    name: 'overview-short-history',
    path: '/dashboard',
    before: storeVisitBaseline,
    data: {
      transactions: buildTransactionLedger().filter((transaction) => transaction.Date >= '2026-06-05'),
      insightTrends: { months: [{ month: '2026-06', total: 640, categories: [{ category_primary: 'FOOD_AND_DRINK', total: 640 }] }] },
    },
  },
  {
    name: 'overview-trends-gaps',
    path: '/dashboard',
    data: {
      insightTrends: {
        months: [
          { month: '2026-01', total: 0, categories: [] },
          { month: '2026-02', total: 3120, categories: [{ category_primary: 'RENT_AND_UTILITIES', total: 1800 }, { category_primary: 'FOOD_AND_DRINK', total: 900 }, { category_primary: 'TRAVEL', total: 420 }] },
          { month: '2026-03', total: 0, categories: [] },
          { month: '2026-04', total: 2700, categories: [{ category_primary: 'RENT_AND_UTILITIES', total: 1700 }, { category_primary: 'FOOD_AND_DRINK', total: 1000 }] },
          { month: '2026-05', total: 3400, categories: [{ category_primary: 'RENT_AND_UTILITIES', total: 1700 }, { category_primary: 'FOOD_AND_DRINK', total: 700 }, { category_primary: 'ENTERTAINMENT', total: 300 }, { category_primary: 'TRAVEL', total: 250 }, { category_primary: 'MEDICAL', total: 200 }, { category_primary: 'OTHER', total: 250 }] },
          { month: '2026-06', total: 1800, categories: [{ category_primary: 'RENT_AND_UTILITIES', total: 1200 }, { category_primary: 'FOOD_AND_DRINK', total: 600 }] },
        ],
      },
    },
  },
  {
    name: 'overview-budgets-500',
    path: '/dashboard',
    expectConsoleErrors: true,
    data: { errors: { '/api/budgets': 500 } },
  },
  {
    name: 'overview-slow-budgets',
    path: '/dashboard',
    allowPending: true,
    data: { delayMs: { '/api/budgets': 60000, '/api/insights/trends': 60000 } },
  },
  { name: 'dashboard-transactions', path: '/dashboard/transactions' },
  { name: 'dashboard-accounts', path: '/dashboard/accounts' },
  { name: 'dashboard-budgets', path: '/dashboard/budgets' },
  {
    name: 'dashboard-budgets-over',
    path: '/dashboard/budgets',
    data: {
      budgets: buildBudgetSummary('2026-06', { FOOD_AND_DRINK: 300, ENTERTAINMENT: 10, TRANSPORTATION: 40 }),
    },
  },
  {
    name: 'chrome-account-menu',
    path: '/dashboard',
    after: openByName('Account menu'),
  },
  {
    name: 'chrome-sheet-overview',
    path: '/dashboard',
    viewports: [390],
    after: openByName('Menu'),
  },
  {
    name: 'chrome-sheet-budgets',
    path: '/dashboard/budgets',
    viewports: [390],
    after: openByName('Menu'),
  },
  {
    name: 'chrome-sticky-scrolled',
    path: '/dashboard',
    after: scrollAndExpectPinnedSubHeader('chrome-sticky-scrolled'),
  },
  {
    name: 'chrome-update-idle',
    path: '/dashboard',
    before: seedSyncMarkers(90),
  },
  {
    name: 'chrome-update-cooling',
    path: '/dashboard',
    before: seedSyncMarkers(18),
  },
  {
    name: 'chrome-update-busy',
    path: '/dashboard',
    allowPending: false,
    data: { delayMs: { '/api/transactions/sync': 60000 } },
    after: async (page) => {
      await page.getByRole('button', { name: 'Update data' }).click()
      await page.waitForTimeout(300)
    },
  },
  {
    name: 'chrome-marketing-menu',
    path: '/',
    viewports: [390],
    after: openByName('Menu'),
  },
]

// Dark variants for the pages where theming matters most.
const darkVariantNames = new Set(['chrome-account-menu', 'chrome-sheet-overview', 'chrome-sheet-budgets', 'chrome-update-cooling', 'chrome-sticky-scrolled', 'landing', 'dashboard-overview', 'dashboard-accounts', 'dashboard-budgets'])

export const scenarios = baseScenarios.flatMap((scenario) => {
  const normalized = { viewports: DEFAULT_VIEWPORTS, theme: 'light', data: {}, ...scenario }
  return darkVariantNames.has(scenario.name)
    ? [normalized, { ...normalized, name: `${scenario.name}-dark`, theme: 'dark' }]
    : [normalized]
})
