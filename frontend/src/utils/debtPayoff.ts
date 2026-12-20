export type PayoffStrategy = 'avalanche' | 'snowball'

export interface DebtInput {
  name: string
  balanceCents: number
  aprPercent: number
  minPaymentCents: number
}

export interface PayoffMonth {
  month: number
  /** Balance of each debt after this month's payments, in input order. */
  balancesCents: number[]
}

export interface PayoffPlan {
  strategy: PayoffStrategy
  months: PayoffMonth[]
  totalInterestCents: number
  /** Debt names in the order each reaches zero. */
  payoffOrder: string[]
}

/** Longest plan the calculator will simulate; anything slower is reported as not payable. */
export const MAX_PAYOFF_MONTHS = 600

const isPositiveInteger = (value: number): boolean => Number.isInteger(value) && value > 0

/**
 * Simulates paying a set of debts with one fixed monthly budget. Every debt gets its
 * minimum; the rest goes to one target debt, chosen by highest rate (avalanche) or
 * smallest balance (snowball), and rolls forward as debts clear. Interest accrues
 * monthly at apr/12, rounded to whole cents. Returns null on invalid input (empty
 * list, zero or negative amounts, negative rate, budget below the minimums) or when
 * the debts are not cleared within MAX_PAYOFF_MONTHS.
 */
export const simulatePayoff = (
  debts: DebtInput[],
  monthlyBudgetCents: number,
  strategy: PayoffStrategy,
): PayoffPlan | null => {
  if (debts.length === 0 || !isPositiveInteger(monthlyBudgetCents)) return null
  for (const debt of debts) {
    if (!isPositiveInteger(debt.balanceCents) || !isPositiveInteger(debt.minPaymentCents)) return null
    if (!Number.isFinite(debt.aprPercent) || debt.aprPercent < 0) return null
  }
  const totalMinimums = debts.reduce((sum, debt) => sum + debt.minPaymentCents, 0)
  if (monthlyBudgetCents < totalMinimums) return null

  const balances = debts.map((debt) => debt.balanceCents)
  const months: PayoffMonth[] = []
  const payoffOrder: string[] = []
  let totalInterestCents = 0

  for (let month = 1; month <= MAX_PAYOFF_MONTHS; month += 1) {
    let available = monthlyBudgetCents
    debts.forEach((debt, index) => {
      if (balances[index] === 0) return
      const interest = Math.round((balances[index] * debt.aprPercent) / 1200)
      balances[index] += interest
      totalInterestCents += interest
    })
    debts.forEach((debt, index) => {
      if (balances[index] === 0) return
      const payment = Math.min(debt.minPaymentCents, balances[index])
      balances[index] -= payment
      available -= payment
    })
    const targets = debts
      .map((debt, index) => ({ debt, index }))
      .filter(({ index }) => balances[index] > 0)
      .sort((first, second) =>
        strategy === 'avalanche'
          ? second.debt.aprPercent - first.debt.aprPercent || balances[first.index] - balances[second.index]
          : balances[first.index] - balances[second.index] || second.debt.aprPercent - first.debt.aprPercent,
      )
    for (const { index } of targets) {
      if (available <= 0) break
      const payment = Math.min(available, balances[index])
      balances[index] -= payment
      available -= payment
    }
    debts.forEach((debt, index) => {
      if (balances[index] === 0 && !payoffOrder.includes(debt.name)) payoffOrder.push(debt.name)
    })
    months.push({ month, balancesCents: [...balances] })
    if (balances.every((balance) => balance === 0)) {
      return { strategy, months, totalInterestCents, payoffOrder }
    }
  }
  return null
}
