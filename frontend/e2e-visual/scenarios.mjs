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

import { FROZEN_NOW_ISO, buildBudgetSummary } from './fixtures.mjs'

const DEFAULT_VIEWPORTS = [1280, 390]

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
const darkVariantNames = new Set(['chrome-account-menu', 'chrome-sheet-overview', 'chrome-sheet-budgets', 'chrome-update-cooling', 'landing', 'dashboard-overview', 'dashboard-accounts', 'dashboard-budgets'])

export const scenarios = baseScenarios.flatMap((scenario) => {
  const normalized = { viewports: DEFAULT_VIEWPORTS, theme: 'light', data: {}, ...scenario }
  return darkVariantNames.has(scenario.name)
    ? [normalized, { ...normalized, name: `${scenario.name}-dark`, theme: 'dark' }]
    : [normalized]
})
