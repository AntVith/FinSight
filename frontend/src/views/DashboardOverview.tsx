import { lazy, Suspense, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { BudgetsCard } from '../components/BudgetsCard/BudgetsCard'
import { CheckInCard } from '../components/CheckInCard/CheckInCard'
import { InsightHistoryList } from '../components/InsightHistoryList/InsightHistoryList'
import { InsightRegionalSkeletonFence } from '../components/InsightSkeleton/InsightSkeleton'
import { MoneyFlowSparkRibbon } from '../components/MoneyFlowSparkRibbon/MoneyFlowSparkRibbon'
import { NetWorthCard } from '../components/NetWorthCard/NetWorthCard'
import { OverviewEmptyState } from '../components/OverviewEmptyState/OverviewEmptyState'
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
import { deriveSpendingBucketsFromLedger, NON_SPEND_CATEGORIES } from '../utils/spendingFromTransactions'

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
  const budgetState = useBudgetSummary(refreshStamp)
  const budgetSummary = budgetState.status === 'ready' ? budgetState.summary : null

  const spendingRibbonFromLedgerOnly = useMemo(
    () => deriveSpendingBucketsFromLedger(transactionsLedger).slice(0, 8),
    [transactionsLedger]
  )

  const spendingCategoriesDerivedFromAi = useMemo(() => {
    if (!insightRendered) return []
    return insightRendered.TopCategories.filter(
      (row) => !NON_SPEND_CATEGORIES.includes(row.category) && row.total_amount > 0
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
        budgets: budgetSummary,
        netWorthDelta:
          baseline === null || accountsLedger.length === 0
            ? null
            : netWorthDeltaSince(accountsLedger, transactionsLedger, baseline, now),
        netWorthCurrent: accountsLedger.length === 0 ? null : computeNetWorth(accountsLedger).netWorth,
      }),
    [now, baseline, transactionsLedger, accountsLedger, budgetSummary]
  )
  const overBudgetAlert = useMemo(() => buildOverBudgetAlert(budgetSummary), [budgetSummary])
  const kpis = useMemo(
    () => computeOverviewKpis(accountsLedger, transactionsLedger, budgetSummary, now),
    [accountsLedger, transactionsLedger, budgetSummary, now]
  )
  const checkInState =
    ledgerShellBusy || budgetState.status === 'loading' ? 'loading' : checkIn.sentence === null ? 'error' : 'ready'
  const trendRefreshKey = `${insightRendered?.ID ?? 'none'}-${refreshStamp ?? 'none'}`

  if (transactionsLedger.length === 0) return <OverviewEmptyState />

  return (
    <div className="space-y-4 sm:space-y-6">
      {lastSyncedAt && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          As of{' '}
          <span className="font-semibold text-gray-800 dark:text-gray-200">{formatSyncTimestamp(lastSyncedAt)}</span>
        </p>
      )}

      <CheckInCard state={checkInState} checkIn={checkIn} alert={overBudgetAlert} onRetry={budgetState.reload} />

      <OverviewKpiStrip kpis={kpis} ledgerLoading={ledgerShellBusy} budgetsStatus={budgetState.status} />

      <NetWorthCard accounts={accountsLedger} transactions={transactionsLedger} now={now} loading={ledgerShellBusy} />

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2 items-start">
        <BudgetsCard status={budgetState.status} summary={budgetSummary} now={now} onRetry={budgetState.reload} />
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
