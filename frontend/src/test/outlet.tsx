import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'

import type { DashboardOutletContext } from '../views/Dashboard'

export const makeOutletContext = (overrides: Partial<DashboardOutletContext> = {}): DashboardOutletContext => ({
  transactionsLedger: [],
  accountsLedger: [],
  insightRendered: null,
  lastSyncedAt: null,
  ledgerShellBusy: false,
  anySyncPulseActive: false,
  insightsRefreshBusy: false,
  insightPipelineErrorMessage: null,
  onRetryInsight: async () => {},
  ...overrides,
})

/** The router tree used by renderWithOutletContext; reuse it with `rerender` to change the context. */
export const outletTree = (child: ReactElement, context: DashboardOutletContext) => (
  <MemoryRouter initialEntries={['/dashboard']}>
    <Routes>
      <Route path="/dashboard" element={<Outlet context={context} />}>
        <Route index element={child} />
      </Route>
      <Route path="/connect" element={<p>connect page</p>} />
    </Routes>
  </MemoryRouter>
)

/** Renders a dashboard child route inside a parent that supplies the outlet context. */
export const renderWithOutletContext = (child: ReactElement, context: DashboardOutletContext) =>
  render(outletTree(child, context))
