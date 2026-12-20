// Baseline scenarios. To add one, append an object to `baseScenarios`:
//   name        unique slug, used in the screenshot file name
//   path        route to open (see src/App.tsx)
//   data        overrides for buildScenarioData() in fixtures.mjs
//   before(page) optional hook run before navigation (route/init-script setup)
//   after(page)  optional hook run after load, before the screenshot (clicks, scrolling)
//   viewportOnly  true to capture only the current viewport instead of the full page
//   viewports   widths to render, default [1280, 390]
//   theme       'light' (default) or 'dark'
//   authenticated  seed fake tokens into sessionStorage, default true for /dashboard, /connect and /account
//   expectConsoleErrors  true when the scenario forces API errors on purpose
//   allowPending  true to screenshot while mocked requests are still in flight (loading states)

import { FROZEN_NOW_ISO, buildBudgetSummary, buildLearnProgress, buildTransactionLedger } from './fixtures.mjs'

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

// Every /account tab, so theme coverage of the account area is checked in light and dark.
const accountTabShots = ['', 'banks', 'appearance', 'privacy', 'security'].map((tab) => ({
  name: `account-${tab || 'general'}`,
  path: tab ? `/account/${tab}` : '/account',
  viewports: [1280, 390],
}))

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


// Quiz helpers: answers are the correct option indexes from src/content/lessons.ts, and `wrongOn` picks a wrong option for one question.
const answerQuiz = (correctIndexes, wrongOn = null) => async (page) => {
  for (const [questionIndex, correctIndex] of correctIndexes.entries()) {
    const optionIndex = questionIndex === wrongOn ? (correctIndex === 0 ? 1 : 0) : correctIndex
    await page.locator(`input[name="quiz-${questionIndex}"]`).nth(optionIndex).check()
  }
}

const checkAnswers = (correctIndexes, wrongOn = null) => async (page) => {
  await answerQuiz(correctIndexes, wrongOn)(page)
  await page.getByRole('button', { name: 'Check answers', exact: true }).click()
  await page.waitForTimeout(900)
  // The check scrolls the summary into view; reset so the sticky bars sit at the top of the full-page capture.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.waitForTimeout(300)
}

const LESSON_ANSWERS = {
  'debit-vs-credit': [1, 1, 1],
  'trump-account-basics': [0, 0, 1],
  'deductions-vs-credits': [0, 0, 0],
}

const ALL_LESSON_IDS = ['debit-vs-credit', 'account-types', 'budget-50-30-20', 'emergency-fund', 'spot-scams', 'compound-interest', 'trump-account-basics', 'trump-account-children', 'tax-year-checklist', 'deductions-vs-credits', 'read-your-paycheck', 'your-w4', 'credit-reports-and-scores', 'what-moves-a-credit-score', 'using-a-credit-card-well', 'what-borrowing-costs', 'debt-payoff-order', 'student-loans-basics', 'student-loan-interest-deduction', 'sinking-funds', 'first-home-costs', 'investing-basics', 'index-funds-fees', 'employer-plan-match', 'traditional-vs-roth-ira']
const allLessonsExcept = (...skipped) => ALL_LESSON_IDS.filter((lessonId) => !skipped.includes(lessonId))

const focusPreviousMonth = async (page) => {
  await page.getByRole('button', { name: 'Previous month' }).click()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Previous month' }).focus()
}

const focusPreviousMonthLatest = async (page) => {
  await page.getByRole('button', { name: 'Previous month' }).focus()
  await page.waitForTimeout(200)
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
  { name: 'learn-new-user', path: '/dashboard/learn?tab=you' },
  {
    name: 'learn-progressed',
    path: '/dashboard/learn?tab=you',
    data: {
      learn: buildLearnProgress(
        ['debit-vs-credit', 'account-types', 'budget-50-30-20', 'emergency-fund'],
        { monthly_income_band: '4k_6k', has_children: true, has_student_loans: true }
      ),
    },
  },
  {
    name: 'learn-track-money',
    path: '/dashboard/learn?tab=money-foundations',
    data: {
      learn: buildLearnProgress(['debit-vs-credit', 'account-types', 'budget-50-30-20', 'emergency-fund']),
    },
  },
  {
    name: 'learn-track-taxes',
    path: '/dashboard/learn?tab=taxes-and-programs',
    data: { learn: buildLearnProgress([], { has_children: true }) },
  },
  {
    name: 'learn-journey-progress',
    path: '/dashboard/learn?tab=you',
    data: {
      learn: buildLearnProgress(['debit-vs-credit', 'account-types', 'budget-50-30-20', 'emergency-fund', 'spot-scams', 'compound-interest', 'read-your-paycheck', 'your-w4']),
    },
  },
  {
    name: 'learn-stage-paychecks',
    path: '/dashboard/learn?tab=paychecks-and-credit',
    data: { learn: buildLearnProgress(['read-your-paycheck', 'your-w4']) },
  },
  {
    name: 'learn-stage-goals-last-tab',
    path: '/dashboard/learn?tab=goals-and-investing',
    data: { learn: buildLearnProgress(['sinking-funds']) },
  },
  { name: 'learn-lesson-payoff', path: '/dashboard/learn/debt-payoff-order' },
  {
    name: 'learn-lesson-payoff-error',
    path: '/dashboard/learn/debt-payoff-order',
    after: async (page) => {
      await page.getByLabel(/Monthly amount for all three debts/).fill('0')
      await page.waitForTimeout(200)
    },
  },
  {
    name: 'learn-tab-switch',
    path: '/dashboard/learn',
    after: async (page) => {
      await page.getByRole('tab', { name: /^Taxes and programs/ }).click()
      await page.waitForTimeout(300)
    },
  },
  { name: 'learn-load-error', path: '/dashboard/learn', expectConsoleErrors: true, data: { errors: { '/api/learn/progress': 500 } } },
  { name: 'learn-lesson', path: '/dashboard/learn/debit-vs-credit' },
  { name: 'budgets-latest-focus', path: '/dashboard/budgets', after: focusPreviousMonthLatest },
  { name: 'budgets-earlier-focus', path: '/dashboard/budgets', after: focusPreviousMonth },
  { name: 'lesson-header-money', path: '/dashboard/learn/account-types' },
  { name: 'lesson-header-taxes', path: '/dashboard/learn/trump-account-basics' },
  {
    name: 'lesson-header-completed',
    path: '/dashboard/learn/debit-vs-credit',
    data: { learn: buildLearnProgress(['debit-vs-credit']) },
  },
  {
    name: 'lesson-results-pass',
    path: '/dashboard/learn/debit-vs-credit',
    data: { learn: buildLearnProgress(['budget-50-30-20']) },
    after: checkAnswers(LESSON_ANSWERS['debit-vs-credit']),
  },
  {
    name: 'lesson-results-level-up',
    path: '/dashboard/learn/debit-vs-credit',
    data: { learn: buildLearnProgress(['account-types']) },
    after: checkAnswers(LESSON_ANSWERS['debit-vs-credit']),
  },
  {
    name: 'lesson-results-partial',
    path: '/dashboard/learn/debit-vs-credit',
    after: checkAnswers(LESSON_ANSWERS['debit-vs-credit'], 1),
  },
  {
    name: 'lesson-results-practice',
    path: '/dashboard/learn/debit-vs-credit',
    data: { learn: buildLearnProgress(['debit-vs-credit']) },
    after: checkAnswers(LESSON_ANSWERS['debit-vs-credit']),
  },
  {
    name: 'lesson-results-save-failed',
    path: '/dashboard/learn/debit-vs-credit',
    expectConsoleErrors: true,
    data: { errors: { '/api/learn/progress/debit-vs-credit': 500 } },
    after: checkAnswers(LESSON_ANSWERS['debit-vs-credit']),
  },
  {
    name: 'lesson-results-last-lesson',
    path: '/dashboard/learn/trump-account-basics',
    data: { learn: buildLearnProgress(allLessonsExcept('trump-account-basics')) },
    after: checkAnswers(LESSON_ANSWERS['trump-account-basics']),
  },
  {
    name: 'chrome-sheet-lesson',
    path: '/dashboard/learn/debit-vs-credit',
    viewports: [390],
    after: openByName('Menu'),
  },
  ...accountTabShots,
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
const darkVariantNames = new Set([...accountTabShots.map((scenario) => scenario.name), ...landingViewportShots.map((scenario) => scenario.name), 'chrome-account-menu', 'chrome-sheet-overview', 'chrome-sheet-budgets', 'chrome-update-cooling', 'chrome-sticky-scrolled', 'landing', 'dashboard-overview', 'dashboard-budgets', 'learn-progressed', 'learn-track-money', 'learn-track-taxes', 'learn-journey-progress', 'learn-stage-paychecks', 'learn-stage-goals-last-tab', 'learn-lesson-payoff', 'learn-lesson', 'budgets-latest-focus', 'budgets-earlier-focus', 'lesson-header-money', 'lesson-header-taxes', 'lesson-header-completed', 'lesson-results-pass', 'lesson-results-level-up', 'lesson-results-partial', 'lesson-results-practice', 'lesson-results-save-failed', 'lesson-results-last-lesson', 'chrome-sheet-lesson'])

export const scenarios = baseScenarios.flatMap((scenario) => {
  const normalized = { viewports: DEFAULT_VIEWPORTS, theme: 'light', data: {}, ...scenario }
  return darkVariantNames.has(scenario.name)
    ? [normalized, { ...normalized, name: `${scenario.name}-dark`, theme: 'dark' }]
    : [normalized]
})
