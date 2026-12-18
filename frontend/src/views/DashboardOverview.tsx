import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'

import { BudgetsCard } from '../components/BudgetsCard/BudgetsCard'
import { CheckInCard } from '../components/CheckInCard/CheckInCard'
import { InsightHistoryList } from '../components/InsightHistoryList/InsightHistoryList'
import { InsightRegionalSkeletonFence } from '../components/InsightSkeleton/InsightSkeleton'
import { MoneyFlowSparkRibbon } from '../components/MoneyFlowSparkRibbon/MoneyFlowSparkRibbon'
import { NetWorthCard } from '../components/NetWorthCard/NetWorthCard'
import { OverviewKpiStrip } from '../components/OverviewKpiStrip/OverviewKpiStrip'
import { RotatingStatusMarquee } from '../components/RotatingStatusMarquee/RotatingStatusMarquee'
import { SpendingByMonthCard } from '../components/SpendingByMonthCard/SpendingByMonthCard'
import { SpendingChart } from '../components/SpendingChart/SpendingChart'
import { TopMerchantsBreakdown } from '../components/TopMerchantsBreakdown/TopMerchantsBreakdown'
import type { DashboardOutletContext } from './Dashboard'
import { useBudgetSummary } from '../hooks/useBudgetSummary'
import { useLastVisit } from '../hooks/useLastVisit'
import { buildCheckIn, buildOverBudgetAlert } from '../utils/checkIn'
import { computeNetWorth, netWorthDeltaSince } from '../utils/netWorth'
import { computeOverviewKpis } from '../utils/overviewMetrics'
import { deriveSpendingBucketsFromLedger } from '../utils/spendingFromTransactions'

const insightPhaseMarqueePhrases = [
  'Reviewing your spending…',
  'Finding unusual charges…',
  'Drafting recommendations…',
] as const

const LazyHeavyInsightRenderer = lazy(async () => {
  const moduleSurface = await import('../components/InsightCard/InsightCard.tsx')
  return { default: moduleSurface.InsightCard }
})

const formatSyncTimestamp = (date: Date): string => {
  const datePart = date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })
  const timePart = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return `${datePart} at ${timePart}`
}

export const DashboardOverview = () => {
  const { transactionsLedger, accountsLedger, insightRendered, insightsRefreshBusy, lastSyncedAt, ledgerShellBusy } =
    useOutletContext<DashboardOutletContext>()
  const [now] = useState(() => new Date())
  const baseline = useLastVisit()
  const refreshStamp = lastSyncedAt?.getTime() ?? null
  const budgets = useBudgetSummary(refreshStamp)

  const spendingRibbonFromLedgerOnly = useMemo(
    () => deriveSpendingBucketsFromLedger(transactionsLedger).slice(0, 8),
    [transactionsLedger]
  )

  const spendingCategoriesDerivedFromAi = useMemo(() => {
    if (!insightRendered) return []
    return insightRendered.TopCategories.filter(
      (row) =>
        !row.category.includes('INCOME') &&
        !row.category.includes('TRANSFER_IN') &&
        row.total_amount > 0
    )
  }, [insightRendered])

  const canonicalSpendingRibbon = spendingCategoriesDerivedFromAi.length
    ? spendingCategoriesDerivedFromAi
    : spendingRibbonFromLedgerOnly

  // Budgets stay null while loading or failed: the builder must never read missing data as "none over".
  const checkIn = useMemo(
    () =>
      buildCheckIn({
        now,
        baseline,
        transactions: transactionsLedger,
        budgets: budgets.summary,
        netWorthDelta:
          baseline === null || accountsLedger.length === 0
            ? null
            : netWorthDeltaSince(accountsLedger, transactionsLedger, baseline, now),
        netWorthCurrent: accountsLedger.length === 0 ? null : computeNetWorth(accountsLedger).netWorth,
      }),
    [now, baseline, transactionsLedger, accountsLedger, budgets.summary]
  )
  const overBudgetAlert = useMemo(() => buildOverBudgetAlert(budgets.summary), [budgets.summary])
  const kpis = useMemo(
    () => computeOverviewKpis(accountsLedger, transactionsLedger, budgets.summary, now),
    [accountsLedger, transactionsLedger, budgets.summary, now]
  )
  const checkInState =
    ledgerShellBusy || budgets.status === 'loading' ? 'loading' : checkIn.sentence === null ? 'error' : 'ready'
  const trendRefreshKey = `${insightRendered?.ID ?? 'none'}-${refreshStamp ?? 'none'}`

  if (transactionsLedger.length === 0) {
    return (
      <section className="relative overflow-hidden rounded-[2rem] border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.03] backdrop-blur px-8 py-14 sm:px-14">
        <div aria-hidden className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-gradient-to-br from-brand-500/30 to-transparent blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 -left-20 w-80 h-80 rounded-full bg-gradient-to-tr from-brand-600/20 via-brand-400/15 to-transparent blur-3xl" />
        <div className="relative max-w-2xl mx-auto text-center space-y-6">
          <span
            aria-hidden
            className="inline-grid place-items-center w-14 h-14 rounded-2xl text-white bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-700/30 ring-1 ring-white/15"
          >
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 17l5-5 4 4 8-8" />
              <path d="M14 8h6v6" />
            </svg>
          </span>
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-brand-700 dark:text-brand-300 mb-3">
              Get started
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-950 dark:text-white">
              Connect a bank to see your dashboard
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-3 max-w-xl mx-auto">
              Link an account to populate your summary, spending charts, and AI insights.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/connect"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 text-white text-sm font-semibold shadow-xl shadow-brand-700/30 hover:brightness-110 transition"
            >
              Connect bank
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {lastSyncedAt && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          As of{' '}
          <span className="font-semibold text-gray-800 dark:text-gray-200">{formatSyncTimestamp(lastSyncedAt)}</span>
        </p>
      )}

      <CheckInCard state={checkInState} checkIn={checkIn} alert={overBudgetAlert} onRetry={budgets.reload} />

      <OverviewKpiStrip kpis={kpis} ledgerLoading={ledgerShellBusy} budgetsStatus={budgets.status} />

      <NetWorthCard accounts={accountsLedger} transactions={transactionsLedger} now={now} loading={ledgerShellBusy} />

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2 items-start">
        <BudgetsCard status={budgets.status} summary={budgets.summary} now={now} onRetry={budgets.reload} />
        <SpendingByMonthCard refreshKey={trendRefreshKey} now={now} />
      </div>

      <section id="insights" aria-live="polite" className="scroll-mt-24">
        {!insightRendered && insightsRefreshBusy && <InsightRegionalSkeletonFence />}

        {!insightRendered && !insightsRefreshBusy && (
          <div className="rounded-[20px] border border-dashed border-gray-300 dark:border-gray-700 p-10 text-center text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-900">
            No insights yet. Tap <strong className="text-gray-950 dark:text-gray-50">Update data</strong> to
            generate your first summary.
          </div>
        )}

        {insightRendered && (
          <div className="relative">
            {insightsRefreshBusy && (
              <div className="absolute inset-x-0 -top-3 z-20 flex justify-center pointer-events-none">
                <span className="px-6 py-1 rounded-full text-[11px] font-semibold tracking-[0.18em] uppercase bg-brand-900/90 text-white shadow-lg min-w-[16rem] text-center">
                  <RotatingStatusMarquee phrases={insightPhaseMarqueePhrases} className="text-white/95" />
                </span>
              </div>
            )}
            <div className={`transition-opacity duration-500 ${insightsRefreshBusy ? 'opacity-80' : 'opacity-100'}`}>
              <Suspense fallback={<InsightRegionalSkeletonFence supportingStatusLabel="Loading insights…" />}>
                <LazyHeavyInsightRenderer insight={insightRendered} />
              </Suspense>
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2 items-start">
        <div className="space-y-4 sm:space-y-6">
          {canonicalSpendingRibbon.length > 0 && <SpendingChart categories={canonicalSpendingRibbon.slice(0, 8)} />}
          <TopMerchantsBreakdown transactions={transactionsLedger} />
        </div>
        <div className="space-y-4 sm:space-y-6">
          <MoneyFlowSparkRibbon transactions={transactionsLedger} />
          <InsightHistoryList refreshKey={insightRendered?.ID ?? null} />
        </div>
      </div>
    </div>
  )
}
