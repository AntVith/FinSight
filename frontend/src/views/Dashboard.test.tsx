import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeAccount, makeInsight, makeTransaction } from '../test/fixtures'
import { server } from '../test/server'
import { installViewport, resetViewport } from '../test/viewport'
import { Dashboard } from './Dashboard'
import { DashboardOverview } from './DashboardOverview'
import { DashboardTransactions } from './DashboardTransactions'

// The profile modal remembers per page session who saw it, so every test signs in a fresh user id.
const session = { authenticatedUser: { id: 7, email: 'fake@example.com' } }
let nextUserId = 700
vi.mock('../context/AuthContext', () => ({
  useAuthenticatedSession: () => session,
}))

const API = 'http://api.test'

const renderDashboard = (path = '/dashboard') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dashboard" element={<Dashboard />}>
          <Route index element={<DashboardOverview />} />
          <Route path="transactions" element={<DashboardTransactions />} />
          <Route path="budgets" element={<h2>Budgets content</h2>} />
          <Route path="learn" element={<h2>Learn content</h2>} />
          <Route path="learn/:lessonId" element={<h2>Lesson content</h2>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )

// The button is disabled while the initial insight request is in flight, so enable-check and click
// happen in one synchronous step that waitFor can retry.
const clickUpdateData = async () => {
  await waitFor(() => {
    const updateButton = screen.getByRole('button', { name: 'Update data' })
    expect(updateButton).toBeEnabled()
    fireEvent.click(updateButton)
  })
}

const useLedger = (transactions = [makeTransaction()], accounts = [makeAccount()]) => {
  server.use(
    http.get(`${API}/api/transactions`, () => HttpResponse.json(transactions)),
    http.get(`${API}/api/accounts`, () => HttpResponse.json(accounts)),
    http.get(`${API}/api/budgets`, () => HttpResponse.json({ month: '2025-03', unbudgeted_spent: 0, budgets: [] })),
    http.get(`${API}/api/insights/trends`, () => HttpResponse.json({ months: [] }))
  )
}

const useInsight = (insight: object | null) => {
  server.use(
    http.get(`${API}/api/insights`, () =>
      insight ? HttpResponse.json(insight) : HttpResponse.json({ status: 'no insights yet' })
    )
  )
}

const profileBody = (showProfilePrompt: boolean) => ({
  first_name: 'Test',
  last_name: 'Person',
  email: 'fake@example.com',
  phone: null,
  age: 30,
  age_bracket: '25-34',
  age_consent_personalization: true,
  marketing_consent: false,
  employment_status: null,
  income_range: null,
  referral_source: null,
  financial_goals: [],
  profile_prompt_skip_count: 0,
  profile_completed: false,
  show_profile_prompt: showProfilePrompt,
})

const useProfile = (showProfilePrompt: boolean) => {
  const requests = { count: 0 }
  server.use(
    http.get(`${API}/api/profile`, () => {
      requests.count += 1
      return HttpResponse.json(profileBody(showProfilePrompt))
    })
  )
  return requests
}

describe('Dashboard', () => {
  beforeEach(() => {
    session.authenticatedUser.id = nextUserId++
    vi.spyOn(console, 'error').mockImplementation(() => {})
    useProfile(false)
  })

  afterEach(() => {
    resetViewport()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('shows a loading state, then the overview with insights', async () => {
    useLedger()
    useInsight(makeInsight())
    renderDashboard()
    expect(screen.getByRole('status', { name: 'Loading your dashboard' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Loading your dashboard' })).not.toBeInTheDocument())
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    expect(await screen.findByText('Fake summary of spending.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Update data' })).toBeEnabled()
  })

  it('places the update time and Update data in the sub-header row, outside the page header', async () => {
    useLedger()
    useInsight(null)
    renderDashboard()
    const updateButton = await screen.findByRole('button', { name: 'Update data' })
    expect(screen.getByText('Not updated yet')).toBeInTheDocument()
    expect(updateButton.closest('header')).toBeNull()
    expect(screen.getByRole('navigation', { name: 'Dashboard sections' })).toContainElement(
      screen.getByRole('link', { name: 'Overview' })
    )
  })

  it('shows the stored sync time next to the button', async () => {
    sessionStorage.setItem('finsight.last_synced_at', '2025-03-04T15:30:00.000Z')
    useLedger()
    useInsight(null)
    renderDashboard()
    expect(await screen.findByText(/^Updated \d/)).toBeInTheDocument()
  })

  it('keeps Update data but drops the tab strip on a phone', async () => {
    installViewport(390)
    useLedger()
    useInsight(null)
    renderDashboard()
    expect(await screen.findByRole('button', { name: 'Update data' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Dashboard sections' })).not.toBeInTheDocument()
  })

  it.each([
    ['/dashboard/transactions', 'Transactions'],
    ['/dashboard', 'Overview'],
  ])('titles %s as %s', async (path, title) => {
    useLedger()
    useInsight(null)
    renderDashboard(path)
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument()
  })

  it('shows an error when the ledger cannot load and dismisses it', async () => {
    const user = userEvent.setup()
    server.use(
      http.get(`${API}/api/transactions`, () => HttpResponse.json({ error: 'x' }, { status: 500 })),
      http.get(`${API}/api/accounts`, () => HttpResponse.json([]))
    )
    useInsight(null)
    renderDashboard()
    expect(await screen.findByText('Could not load your data.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByText('Could not load your data.')).not.toBeInTheDocument()
  })

  it('shows an insight error and retries', async () => {
    const user = userEvent.setup()
    useLedger()
    let attempts = 0
    server.use(
      http.get(`${API}/api/insights`, () => {
        attempts += 1
        return attempts === 1 ? HttpResponse.json({ error: 'x' }, { status: 500 }) : HttpResponse.json(makeInsight())
      })
    )
    renderDashboard()
    expect(await screen.findByText('Insights temporarily unavailable.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Fake summary of spending.')).toBeInTheDocument()
  })

  it('syncs, reloads, and waits for a fresher insight', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let syncCalls = 0
    let insightCalls = 0
    server.use(
      http.get(`${API}/api/transactions`, () => HttpResponse.json([makeTransaction()])),
      http.get(`${API}/api/accounts`, () => HttpResponse.json([makeAccount()])),
      http.post(`${API}/api/transactions/sync`, () => {
        syncCalls += 1
        return HttpResponse.json({ status: 'accepted' }, { status: 202 })
      }),
      http.get(`${API}/api/insights`, () => {
        insightCalls += 1
        // Initial load and the first poll return the old insight; later polls return a fresh one.
        return HttpResponse.json(
          insightCalls <= 2
            ? makeInsight({ UpdatedAt: '2025-03-04T00:00:00Z' })
            : makeInsight({ Summary: 'Brand new summary.', UpdatedAt: '2025-03-05T00:00:00Z' })
        )
      })
    )

    renderDashboard()
    expect(await screen.findByText('Fake summary of spending.')).toBeInTheDocument()

    await clickUpdateData()
    await waitFor(() => expect(syncCalls).toBe(1))
    expect(await screen.findByRole('button', { name: /Updating/ })).toBeDisabled()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2600)
    })
    expect(await screen.findByText('Brand new summary.')).toBeInTheDocument()
    expect(sessionStorage.getItem('finsight.last_synced_at')).not.toBeNull()
    expect(screen.getByRole('button', { name: /Next update in/ })).toBeDisabled()
  })

  it('stops polling when the insight request fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let insightCalls = 0
    useLedger()
    server.use(
      http.post(`${API}/api/transactions/sync`, () => HttpResponse.json({ status: 'accepted' }, { status: 202 })),
      http.get(`${API}/api/insights`, () => {
        insightCalls += 1
        return insightCalls === 1 ? HttpResponse.json(makeInsight()) : HttpResponse.json({ error: 'x' }, { status: 500 })
      })
    )
    renderDashboard()
    await screen.findByText('Fake summary of spending.')
    await clickUpdateData()
    expect(await screen.findByText('Insights temporarily unavailable.')).toBeInTheDocument()
  })

  it('gives up polling after the timeout', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    useLedger()
    useInsight(makeInsight())
    server.use(http.post(`${API}/api/transactions/sync`, () => HttpResponse.json({ status: 'accepted' }, { status: 202 })))
    renderDashboard()
    await screen.findByText('Fake summary of spending.')
    await clickUpdateData()
    await screen.findByRole('button', { name: /Updating/ })

    // Every poll round trip does real I/O between fake timer ticks, so a single
    // 125 s jump can finish before the loop reaches its deadline. Step one poll
    // interval at a time until the loop gives up.
    const failureNotice = 'Your insight could not be generated. Try updating again later.'
    for (let step = 0; step < 100 && !screen.queryByText(failureNotice); step += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2_500)
        await new Promise((resolve) => window.setTimeout(resolve, 5))
      })
    }
    expect(screen.getByText(failureNotice)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: /Updating/ })).not.toBeInTheDocument())
  }, 30_000)

  it('explains the sync cooldown on 429', async () => {
    useLedger()
    useInsight(null)
    server.use(http.post(`${API}/api/transactions/sync`, () => HttpResponse.json({ error: 'cooldown' }, { status: 429 })))
    renderDashboard()
    await screen.findByRole('heading', { name: 'Overview' })
    await clickUpdateData()
    expect(await screen.findByText('Sync cooldown is active. You can refresh about once per hour.')).toBeInTheDocument()
  })

  it('shows a generic message for other sync failures', async () => {
    useLedger()
    useInsight(null)
    server.use(http.post(`${API}/api/transactions/sync`, () => HttpResponse.json({ error: 'x' }, { status: 409 })))
    renderDashboard()
    await screen.findByRole('heading', { name: 'Overview' })
    await clickUpdateData()
    expect(await screen.findByText('Update failed, try reconnecting via Connect bank.')).toBeInTheDocument()
  })

  it('treats network failures during sync as a generic failure', async () => {
    useLedger()
    useInsight(null)
    server.use(http.post(`${API}/api/transactions/sync`, () => HttpResponse.error()))
    renderDashboard()
    await screen.findByRole('heading', { name: 'Overview' })
    await clickUpdateData()
    expect(await screen.findByText('Update failed, try reconnecting via Connect bank.')).toBeInTheDocument()
  })

  it('restores the last sync time from session storage, tolerating bad values', async () => {
    sessionStorage.setItem('finsight.last_synced_at', '2025-03-04T15:30:00.000Z')
    useLedger()
    useInsight(null)
    const { unmount } = renderDashboard()
    expect(await screen.findByText(/As of/)).toBeInTheDocument()
    unmount()

    sessionStorage.setItem('finsight.last_synced_at', 'not-a-date')
    renderDashboard()
    await screen.findByRole('heading', { name: 'Overview' })
    expect(screen.queryByText(/As of/)).not.toBeInTheDocument()
  })

  it('cancels an in-flight poll on unmount', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    useLedger()
    useInsight(makeInsight())
    server.use(http.post(`${API}/api/transactions/sync`, () => HttpResponse.json({ status: 'accepted' }, { status: 202 })))
    const { unmount } = renderDashboard()
    await screen.findByText('Fake summary of spending.')
    await clickUpdateData()
    await screen.findByRole('button', { name: /Updating/ })
    unmount()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
  })

  it('renders the transactions tab from the shared ledger', async () => {
    useLedger([makeTransaction({ Name: 'Corner Shop' })], [makeAccount({ name: 'Everyday' })])
    useInsight(null)
    renderDashboard('/dashboard/transactions')
    const table = await screen.findByRole('table')
    expect(within(table).getByText('Corner Shop')).toBeInTheDocument()
  })

  it('mounts the finish-your-profile modal once when the prompt is due', async () => {
    useLedger()
    useInsight(makeInsight())
    const profileRequests = useProfile(true)
    renderDashboard()
    expect(await screen.findByRole('dialog', { name: 'Finish your profile' })).toBeInTheDocument()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    // A request from a previous test can land late, so assert the count stops growing instead of its value.
    const requestsAtOpen = profileRequests.count
    await new Promise((resolve) => window.setTimeout(resolve, 50))
    expect(profileRequests.count).toBe(requestsAtOpen)
  })

  it('shows no profile modal when the prompt is not due', async () => {
    useLedger()
    useInsight(makeInsight())
    const profileRequests = useProfile(false)
    renderDashboard()
    await screen.findByText('Fake summary of spending.')
    await waitFor(() => expect(profileRequests.count).toBe(1))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders no shell h1 or header on lesson routes', async () => {
    useLedger([makeTransaction({ Name: 'Corner Shop' })], [makeAccount({ name: 'Everyday' })])
    useInsight(null)
    renderDashboard('/dashboard/learn/some-lesson')
    expect(await screen.findByText('Lesson content')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  })

  it.each([
    ['/dashboard', 'Overview'],
    ['/dashboard/transactions', 'Transactions'],
    ['/dashboard/budgets', 'Budgets'],
    ['/dashboard/learn', 'Learn'],
  ])('gives %s one screen-reader-only h1 named %s and no Dashboard eyebrow', async (path, title) => {
    useLedger()
    useInsight(null)
    renderDashboard(path)
    const headings = await screen.findAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]).toHaveTextContent(title)
    expect(headings[0]).toHaveClass('sr-only')
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument()
  })

  it('keeps the overview skeleton h1 screen-reader-only', () => {
    useLedger()
    useInsight(null)
    renderDashboard()
    expect(screen.getByRole('heading', { level: 1, name: 'Overview' })).toHaveClass('sr-only')
  })

  it('shows the current tab label beside Update data on a phone', async () => {
    installViewport(390)
    useLedger()
    useInsight(null)
    renderDashboard('/dashboard/budgets')
    expect(await screen.findByRole('button', { name: 'Update data' })).toBeInTheDocument()
    expect(screen.getByTestId('current-tab-label')).toHaveTextContent('Budgets')
  })

  it('moves focus to the tab h1 after a mobile menu navigation', async () => {
    const user = userEvent.setup()
    useLedger()
    useInsight(null)
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Link to="/dashboard/transactions" state={{ focusHeading: true }}>
          Menu row
        </Link>
        <Routes>
          <Route path="/dashboard" element={<Dashboard />}>
            <Route index element={<DashboardOverview />} />
            <Route path="transactions" element={<DashboardTransactions />} />
          </Route>
        </Routes>
      </MemoryRouter>
    )
    await screen.findByText('Not updated yet')
    await screen.findByRole('heading', { level: 1, name: 'Overview' })
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Loading your dashboard' })).not.toBeInTheDocument())
    await user.click(screen.getByRole('link', { name: 'Menu row' }))
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Transactions' })).toHaveFocus())
  })
})
