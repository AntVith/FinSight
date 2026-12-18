import { useCallback, useEffect, useState } from 'react'

import { fetchBudgets } from '../api/client'
import type { BudgetSummary } from '../types'

export type BudgetSummaryStatus = 'loading' | 'ready' | 'error'

export interface BudgetSummaryState {
  /** Null while loading and after a failure, so callers never mistake missing data for "none over". */
  summary: BudgetSummary | null
  status: BudgetSummaryStatus
  reload: () => void
}

/** Loads the current month's budgets; reloads whenever `refreshKey` changes (for example after Update data). */
export const useBudgetSummary = (refreshKey: number | null): BudgetSummaryState => {
  const [summary, setSummary] = useState<BudgetSummary | null>(null)
  const [status, setStatus] = useState<BudgetSummaryStatus>('loading')
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const handle = window.setTimeout(() => {
      void (async () => {
        // A refetch drops the old summary so stale budgets never drive the alert or the check-in.
        setSummary(null)
        setStatus('loading')
        try {
          const loaded = await fetchBudgets()
          if (cancelled) return
          setSummary(loaded)
          setStatus('ready')
        } catch {
          if (cancelled) return
          setSummary(null)
          setStatus('error')
        }
      })()
    }, 0)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [refreshKey, reloadToken])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  return { summary, status, reload }
}
