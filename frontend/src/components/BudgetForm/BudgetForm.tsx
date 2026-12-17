import { useState } from 'react'
import type { FormEvent } from 'react'

import { formatCategoryName } from '../../utils/formatters'

interface Props {
  existingCategories: string[]
  editingCategory: string | null
  initialLimit: number | null
  onSave: (categoryPrimary: string, monthlyLimit: number) => Promise<void>
  onCancelEdit: () => void
}

const BUDGETABLE_CATEGORIES = [
  'BANK_FEES',
  'ENTERTAINMENT',
  'FOOD_AND_DRINK',
  'GENERAL_MERCHANDISE',
  'GENERAL_SERVICES',
  'GOVERNMENT_AND_NON_PROFIT',
  'HOME_IMPROVEMENT',
  'MEDICAL',
  'PERSONAL_CARE',
  'RENT_AND_UTILITIES',
  'TRANSPORTATION',
  'TRAVEL',
  'OTHER',
] as const

export const BudgetForm = ({
  existingCategories,
  editingCategory,
  initialLimit,
  onSave,
  onCancelEdit,
}: Props) => {
  const availableCategories = BUDGETABLE_CATEGORIES.filter(
    (category) => !existingCategories.includes(category)
  )
  const [selectedCategory, setSelectedCategory] = useState<string>(availableCategories[0] ?? '')
  const [limitInput, setLimitInput] = useState<string>(
    initialLimit === null ? '' : String(initialLimit)
  )
  const [saveBusy, setSaveBusy] = useState(false)
  const [formErrorMessage, setFormErrorMessage] = useState<string | null>(null)

  const activeCategory = editingCategory ?? selectedCategory

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsedLimit = Number(limitInput)
    if (!activeCategory) {
      setFormErrorMessage('Choose a category.')
      return
    }
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      setFormErrorMessage('Enter a monthly limit greater than 0.')
      return
    }
    setSaveBusy(true)
    setFormErrorMessage(null)
    try {
      await onSave(activeCategory, parsedLimit)
      setLimitInput('')
    } catch {
      setFormErrorMessage('Could not save this budget. Try again.')
    } finally {
      setSaveBusy(false)
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="rounded-3xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.03] px-5 py-4 space-y-3"
    >
      <h2 className="text-xs uppercase tracking-[0.3em] text-gray-400 dark:text-gray-500">
        {editingCategory ? `Edit ${formatCategoryName(editingCategory)} budget` : 'Set a budget'}
      </h2>
      <div className="flex flex-col sm:flex-row gap-3">
        {editingCategory ? null : (
          <label className="flex-1 text-sm text-gray-600 dark:text-gray-400">
            Category
            <select
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-gray-100"
            >
              {availableCategories.map((category) => (
                <option key={category} value={category}>
                  {formatCategoryName(category)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex-1 text-sm text-gray-600 dark:text-gray-400">
          Monthly limit (USD)
          <input
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            value={limitInput}
            onChange={(event) => setLimitInput(event.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-gray-100"
          />
        </label>
        <div className="flex items-end gap-2">
          <button
            type="submit"
            disabled={saveBusy || (!editingCategory && availableCategories.length === 0)}
            className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-brand-600 via-brand-700 to-purple-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {saveBusy ? 'Saving…' : 'Save budget'}
          </button>
          {editingCategory && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-4 py-2.5 text-sm font-medium text-gray-500 dark:text-gray-400"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
      {formErrorMessage && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {formErrorMessage}
        </p>
      )}
    </form>
  )
}
