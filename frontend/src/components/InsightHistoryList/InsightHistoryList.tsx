import { useEffect, useState } from 'react'

import { fetchInsightHistory } from '../../api/client'
import type { InsightHistoryItem } from '../../types'

interface Props {
  refreshKey: number | null
}

const formatPeriodLabel = (periodStart: string): string => {
  const [year, month] = periodStart.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

const formatRunTime = (createdAt: string): string =>
  new Date(createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export const InsightHistoryList = ({ refreshKey }: Props) => {
  const [historyEntries, setHistoryEntries] = useState<InsightHistoryItem[]>([])
  const [loadBusy, setLoadBusy] = useState(true)
  const [loadErrorMessage, setLoadErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const handle = window.setTimeout(() => {
      void (async () => {
        setLoadBusy(true)
        setLoadErrorMessage(null)
        try {
          const loadedEntries = await fetchInsightHistory(12)
          if (!cancelled) setHistoryEntries(loadedEntries)
        } catch {
          if (!cancelled) setLoadErrorMessage('Could not load your past insights.')
        } finally {
          if (!cancelled) setLoadBusy(false)
        }
      })()
    }, 0)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [refreshKey])

  return (
    <section
      aria-labelledby="insight-history-heading"
      className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 text-gray-900 dark:text-gray-50"
    >
      <h2 id="insight-history-heading" className="text-lg font-semibold mb-4">
        Past insights
      </h2>

      {loadBusy && (
        <p role="status" className="text-sm text-gray-500 dark:text-gray-400">
          Loading past insights…
        </p>
      )}

      {!loadBusy && loadErrorMessage && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {loadErrorMessage}
        </p>
      )}

      {!loadBusy && !loadErrorMessage && historyEntries.length === 0 && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          No past insights yet. Each sync adds one.
        </p>
      )}

      {!loadBusy && !loadErrorMessage && historyEntries.length > 0 && (
        <ul className="space-y-4">
          {historyEntries.map((entry) => (
            <li key={entry.id} className="border-t border-gray-200 dark:border-gray-700 pt-4 first:border-t-0 first:pt-0">
              <p className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                {formatPeriodLabel(entry.period_start)} · {formatRunTime(entry.created_at)}
              </p>
              <p className="text-sm">{entry.summary}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
