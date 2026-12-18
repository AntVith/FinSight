import { useCallback, useEffect, useState } from 'react'

import { fetchBudgets, removeBudget, saveBudget } from '../api/client'
import { BudgetForm } from '../components/BudgetForm/BudgetForm'
import { BudgetRow } from '../components/BudgetRow/BudgetRow'
import type { BudgetLine, BudgetSummary } from '../types'
import { formatCurrency } from '../utils/formatters'

const toMonthKey = (date: Date): string =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`

const shiftMonth = (monthKey: string, delta: number): string => {
  const [year, month] = monthKey.split('-').map(Number)
  return toMonthKey(new Date(Date.UTC(year, month - 1 + delta, 1)))
}

const formatMonthLabel = (monthKey: string): string => {
  const [year, month] = monthKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export const DashboardBudgets = () => {
  const currentMonthKey = toMonthKey(new Date())
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey)
  const [budgetSummary, setBudgetSummary] = useState<BudgetSummary | null>(null)
  const [loadBusy, setLoadBusy] = useState(true)
  const [loadErrorMessage, setLoadErrorMessage] = useState<string | null>(null)
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(null)
  const [editingLine, setEditingLine] = useState<BudgetLine | null>(null)
  const [removingCategory, setRemovingCategory] = useState<string | null>(null)

  const loadBudgets = useCallback(async (month: string) => {
    setLoadBusy(true)
    setLoadErrorMessage(null)
    try {
      setBudgetSummary(await fetchBudgets(month))
    } catch {
      setLoadErrorMessage('Could not load your budgets.')
    } finally {
      setLoadBusy(false)
    }
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => void loadBudgets(selectedMonth), 0)
    return () => window.clearTimeout(handle)
  }, [loadBudgets, selectedMonth])

  const handleSave = async (categoryPrimary: string, monthlyLimit: number) => {
    await saveBudget(categoryPrimary, monthlyLimit)
    setEditingLine(null)
    setActionErrorMessage(null)
    await loadBudgets(selectedMonth)
  }

  const handleRemove = async (budgetLine: BudgetLine) => {
    setRemovingCategory(budgetLine.category_primary)
    setActionErrorMessage(null)
    try {
      await removeBudget(budgetLine.category_primary)
      await loadBudgets(selectedMonth)
    } catch {
      setActionErrorMessage('Could not remove that budget. Try again.')
    } finally {
      setRemovingCategory(null)
    }
  }

  const isCurrentMonth = selectedMonth === currentMonthKey
  const budgetLines = budgetSummary?.budgets ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}
            className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-white/10 text-sm"
          >
            Previous
          </button>
          <span className="text-sm font-semibold text-gray-900 dark:text-white min-w-[9rem] text-center">
            {formatMonthLabel(selectedMonth)}
          </span>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}
            disabled={isCurrentMonth}
            className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-white/10 text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
        {budgetSummary && !loadBusy && (
          <span className="text-sm text-gray-500 dark:text-gray-400">
            Unbudgeted spend: {formatCurrency(budgetSummary.unbudgeted_spent)}
          </span>
        )}
      </div>

      <BudgetForm
        key={editingLine?.category_primary ?? 'new'}
        existingCategories={budgetLines.map((line) => line.category_primary)}
        editingCategory={editingLine?.category_primary ?? null}
        initialLimit={editingLine?.monthly_limit ?? null}
        onSave={handleSave}
        onCancelEdit={() => setEditingLine(null)}
      />

      {actionErrorMessage && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {actionErrorMessage}
        </p>
      )}

      {loadBusy && !budgetSummary ? (
        <div className="flex items-center gap-3 py-8 text-gray-500 dark:text-gray-400">
          <span className="inline-flex w-6 h-6 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
          <p>Loading budgets…</p>
        </div>
      ) : loadErrorMessage ? (
        <div className="rounded-3xl border border-red-300/70 dark:border-red-900/70 bg-white/90 dark:bg-red-950/30 px-5 py-4 text-red-900 dark:text-red-200 text-sm flex justify-between gap-4">
          <span>{loadErrorMessage}</span>
          <button type="button" onClick={() => void loadBudgets(selectedMonth)} className="font-semibold">
            Retry
          </button>
        </div>
      ) : budgetLines.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400 py-4">
          No budgets yet. Set a monthly limit for a category to track your pace.
        </p>
      ) : (
        <ul className="space-y-3">
          {budgetLines.map((budgetLine) => (
            <BudgetRow
              key={budgetLine.category_primary}
              budgetLine={budgetLine}
              isCurrentMonth={isCurrentMonth}
              onEdit={setEditingLine}
              onRemove={(line) => void handleRemove(line)}
              removeBusy={removingCategory === budgetLine.category_primary}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
