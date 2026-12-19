import { useCallback, useEffect, useState } from 'react'

import { fetchAccounts, fetchInsightTrends } from '../api/client'
import type { Account, InsightTrends } from '../types'

export type LearnNumbersStatus = 'loading' | 'ready' | 'error'

export interface LearnNumbersState {
  accounts: Account[]
  trends: InsightTrends | null
  status: LearnNumbersStatus
  reload: () => void
}

/**
 * Reads accounts and spending trends for the Learn "your numbers" panel.
 * Read-only and browser-side: nothing here is sent anywhere else.
 */
export const useLearnNumbers = (): LearnNumbersState => {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [trends, setTrends] = useState<InsightTrends | null>(null)
  const [status, setStatus] = useState<LearnNumbersStatus>('loading')
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const handle = window.setTimeout(() => {
      void (async () => {
        setStatus('loading')
        try {
          const [loadedAccounts, loadedTrends] = await Promise.all([fetchAccounts(), fetchInsightTrends()])
          if (cancelled) return
          setAccounts(loadedAccounts)
          setTrends(loadedTrends)
          setStatus('ready')
        } catch {
          if (cancelled) return
          setAccounts([])
          setTrends(null)
          setStatus('error')
        }
      })()
    }, 0)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [reloadToken])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  return { accounts, trends, status, reload }
}
