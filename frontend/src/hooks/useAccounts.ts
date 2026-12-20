import { useCallback, useEffect, useState } from 'react'

import { fetchAccounts } from '../api/client'
import type { Account } from '../types'

export type AccountsStatus = 'loading' | 'ready' | 'error'

export interface AccountsState {
  accountsLedger: Account[]
  status: AccountsStatus
  reload: () => void
}

/** Loads the linked accounts for screens that sit outside the dashboard ledger. */
export const useAccounts = (): AccountsState => {
  const [accountsLedger, setAccountsLedger] = useState<Account[]>([])
  const [status, setStatus] = useState<AccountsStatus>('loading')
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const handle = window.setTimeout(() => {
      void (async () => {
        setStatus('loading')
        try {
          const loaded = await fetchAccounts()
          if (cancelled) return
          setAccountsLedger(loaded)
          setStatus('ready')
        } catch {
          if (cancelled) return
          setAccountsLedger([])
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

  return { accountsLedger, status, reload }
}
