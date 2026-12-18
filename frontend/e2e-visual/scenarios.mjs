// Baseline scenarios. To add one, append an object to `baseScenarios`:
//   name        unique slug, used in the screenshot file name
//   path        route to open (see src/App.tsx)
//   data        overrides for buildScenarioData() in fixtures.mjs
//   before(page) optional hook run before navigation (route/init-script setup)
//   after(page)  optional hook run after load, before the screenshot (clicks, scrolling)
//   viewportOnly  true to capture only the current viewport instead of the full page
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

const LANDING_VIEWPORTS = [1280, 1024, 390]

const SETTLE_MS = 900

// Scrolls through the page once so every reveal-on-scroll block has entered, then returns to the top.
const revealWholePage = async (page) => {
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < height; y += 500) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
    await page.waitForTimeout(40)
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.waitForTimeout(SETTLE_MS)
}

const centerOnHeading = (text) => async (page) => {
  await page.evaluate((needle) => {
    const heading = [...document.querySelectorAll('h2')].find((node) => node.textContent === needle)
    heading?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }, text)
  await page.waitForTimeout(SETTLE_MS)
}

const scrollToFlow = async (page) => {
  await page.evaluate(() => {
    document.querySelector('[role="img"][aria-label^="Linked cash"]')?.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  await page.waitForTimeout(SETTLE_MS)
}

const scrollToFooter = async (page) => {
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  await page.waitForTimeout(SETTLE_MS)
}

const TOUR_TITLES = ['Connect', 'Plan', 'Search', 'Grow', 'Understand']

// Desktop pins the stage and scrolls; the phone layout swaps panels with tabs.
const showTourStep = (index) => async (page) => {
  const isDesktop = await page.evaluate(() => window.innerWidth >= 768)
  if (isDesktop) {
    await page.evaluate((stepIndex) => {
      const sentinel = document.querySelector(`[data-step-index="${stepIndex}"]`)
      if (!sentinel) return
      const box = sentinel.getBoundingClientRect()
      window.scrollBy({ top: box.top + box.height / 2 - window.innerHeight / 2, behavior: 'instant' })
    }, index)
  } else {
    await page.evaluate(() => document.getElementById('what-it-does')?.scrollIntoView({ behavior: 'instant' }))
    await page.getByRole('tab', { name: TOUR_TITLES[index], exact: true }).click()
  }
  await page.waitForTimeout(SETTLE_MS)
}

// Vite inlines VITE_* into each module; blanking the demo pair in the served module reproduces a build without demo credentials.
const withoutDemoCredentials = async (page) => {
  await page.route('**/src/context/AuthContext.tsx*', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(/"VITE_DEMO_(EMAIL|PASSWORD)": "[^"]*"/g, '"VITE_DEMO_$1": ""')
    await route.fulfill({ response, body })
  })
}

const landingViewportShots = [
  { name: 'landing-top', after: revealWholePage },
  { name: 'landing-flow', after: scrollToFlow },
  ...TOUR_TITLES.map((title, index) => ({
    name: `landing-tour-${index + 1}-${title.toLowerCase()}`,
    after: async (page) => {
      await revealWholePage(page)
      await page.evaluate(() => document.getElementById('what-it-does')?.scrollIntoView({ behavior: 'instant' }))
      await page.waitForTimeout(300)
      await showTourStep(index)(page)
    },
  })),
  { name: 'landing-statement', after: centerOnHeading('Money is simpler when it is all in one place.') },
  { name: 'landing-security', after: centerOnHeading('Connected, never in control.') },
  { name: 'landing-questions', after: centerOnHeading('Questions') },
  { name: 'landing-closing', after: centerOnHeading('Start with a clear picture.') },
  { name: 'landing-footer', after: scrollToFooter },
].map((scenario) => ({ path: '/', viewportOnly: true, viewports: LANDING_VIEWPORTS, ...scenario }))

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
  { name: 'landing', path: '/', viewports: LANDING_VIEWPORTS, after: revealWholePage },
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
  ...landingViewportShots,
  {
    name: 'landing-reduced-motion',
    path: '/',
    viewports: [1280],
    before: (page) => page.emulateMedia({ reducedMotion: 'reduce' }),
  },
  {
    name: 'landing-demo-off',
    path: '/',
    viewports: [1280, 390],
    before: withoutDemoCredentials,
    after: revealWholePage,
  },
  {
    name: 'chrome-marketing-menu',
    path: '/',
    viewports: [390],
    after: openByName('Menu'),
  },
]

// Dark variants for the pages where theming matters most.
const darkVariantNames = new Set([...landingViewportShots.map((scenario) => scenario.name), 'chrome-account-menu', 'chrome-sheet-overview', 'chrome-sheet-budgets', 'chrome-update-cooling', 'chrome-sticky-scrolled', 'landing', 'dashboard-overview', 'dashboard-accounts', 'dashboard-budgets'])

export const scenarios = baseScenarios.flatMap((scenario) => {
  const normalized = { viewports: DEFAULT_VIEWPORTS, theme: 'light', data: {}, ...scenario }
  return darkVariantNames.has(scenario.name)
    ? [normalized, { ...normalized, name: `${scenario.name}-dark`, theme: 'dark' }]
    : [normalized]
})
