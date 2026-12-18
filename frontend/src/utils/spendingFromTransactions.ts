import type { CategorySummary, Transaction } from '../types'

/**
 * Plaid primary categories that never count as spending. Mirrors `NonSpendCategories` in
 * backend/db/repository/spend.go so the Overview, the budgets and the insights agree.
 */
export const NON_SPEND_CATEGORIES: readonly string[] = ['INCOME', 'TRANSFER_IN', 'TRANSFER_OUT', 'LOAN_PAYMENTS']

/** True for an outflow that counts as spending (card payments and transfers do not). */
export const isSpendOutflow = (transaction: Transaction): boolean =>
  transaction.Amount > 0 && !NON_SPEND_CATEGORIES.includes(transaction.CategoryPrimary ?? '')

/**
 * Mirrors dashboard spending exclusions: excludes inflows-like categories while summing outbound debits only.
 */
export const deriveSpendingBucketsFromLedger = (
  transactionsListReadonly: Transaction[] | null | undefined
): CategorySummary[] => {
  const safeLedger = Array.isArray(transactionsListReadonly) ? transactionsListReadonly : []
  const runningBucket = new Map<string, CategorySummary>()
  safeLedger.forEach((transactionRow) => {
    if (!isSpendOutflow(transactionRow)) {
      return
    }

    const categoryLabel = transactionRow.CategoryPrimary ?? ''

    const priorBucket = runningBucket.get(categoryLabel) ?? {
      category: categoryLabel,
      total_amount: 0,
      count: 0,
    }

    priorBucket.total_amount += transactionRow.Amount
    priorBucket.count += 1
    runningBucket.set(categoryLabel, priorBucket)
  })

  const sortedDescending = [...runningBucket.values()].sort(
    (leftHand, rightHand) => rightHand.total_amount - leftHand.total_amount
  )

  return sortedDescending.filter((aggregateRow) => aggregateRow.category !== '')
}

/** Latest calendar day among posted transaction rows (yyyy-mm-dd lexical compare safe). */
export const deriveLatestTransactionCalendarDayLexical = (
  transactionsListReadonly: Transaction[] | null | undefined
): string | null => {
  if (!Array.isArray(transactionsListReadonly) || transactionsListReadonly.length === 0) {
    return null
  }
  let highestLexicalCandidate: string | null = null
  transactionsListReadonly.forEach((transactionRow) => {
    if (typeof transactionRow.Date !== 'string' || transactionRow.Date.length < 10) {
      return
    }
    const daySlice = transactionRow.Date.slice(0, 10)
    if (
      highestLexicalCandidate === null ||
      daySlice.localeCompare(highestLexicalCandidate) > 0
    ) {
      highestLexicalCandidate = daySlice
    }
  })
  return highestLexicalCandidate
}
