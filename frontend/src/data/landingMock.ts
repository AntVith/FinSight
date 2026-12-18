import type {
  LandingAccountGroup,
  LandingAccountGroupId,
  LandingShotBudget,
  LandingTourStep,
} from '../types'

/**
 * Hero visual sample accounts (illustrative names and balances; never sent to APIs).
 * Order is what you own first, then what you owe.
 */
export const landingAccountGroups: LandingAccountGroup[] = [
  {
    id: 'cash',
    label: 'Cash',
    kind: 'asset',
    accounts: [
      { name: 'Checking', balance: 8240 },
      { name: 'Savings', balance: 4240 },
    ],
  },
  {
    id: 'investments',
    label: 'Investments',
    kind: 'asset',
    accounts: [
      { name: 'Brokerage', balance: 24750 },
      { name: '401(k)', balance: 33200 },
    ],
  },
  {
    id: 'credit',
    label: 'Credit',
    kind: 'liability',
    accounts: [{ name: 'Credit card', balance: 1320 }],
  },
  {
    id: 'loans',
    label: 'Loans',
    kind: 'liability',
    accounts: [
      { name: 'Student loan', balance: 14600 },
      { name: 'Auto loan', balance: 6300 },
    ],
  },
]

export interface LandingNetWorthSummary {
  groupTotals: Record<LandingAccountGroupId, number>
  owned: number
  owed: number
  netWorth: number
}

/** Derives group totals, what you own, what you owe, and net worth from the sample accounts. */
export const summarizeLandingAccounts = (
  groups: LandingAccountGroup[],
): LandingNetWorthSummary => {
  const groupTotals: Record<LandingAccountGroupId, number> = {
    cash: 0,
    investments: 0,
    credit: 0,
    loans: 0,
  }
  let owned = 0
  let owed = 0
  for (const group of groups) {
    const total = group.accounts.reduce((sum, account) => sum + account.balance, 0)
    groupTotals[group.id] = total
    if (group.kind === 'asset') owned += total
    else owed += total
  }
  return { groupTotals, owned, owed, netWorth: owned - owed }
}

export const landingNetWorthSummary = summarizeLandingAccounts(landingAccountGroups)

/** Fixed demo delta shown beside net worth in the hero visual. */
export const landingNetWorthDelta = 3140

export const landingFlowCaption =
  'Cash, investments, credit, and loans from your linked accounts, in one net worth.'

export const landingFlowFinePrint =
  'Net worth is what you own minus what you owe, from your latest balances. The history line is an estimate from transactions and leaves out investment price changes and loan interest.'

/**
 * Tour copy. The Search line is the shorter one from the spec; the fuller
 * "Filter by category, date, or merchant" wording waits on engineering sign-off.
 */
export const landingTourSteps: LandingTourStep[] = [
  {
    id: 'connect',
    title: 'Connect',
    description:
      'Link your accounts once through Plaid. After that, one update here replaces checking each one. Read-only, so FinSight can see activity but never move money.',
  },
  {
    id: 'plan',
    title: 'Plan',
    description: 'Set a monthly limit for any category and see how you are pacing.',
  },
  {
    id: 'search',
    title: 'Search',
    description: 'Every transaction in one list, searchable.',
  },
  {
    id: 'grow',
    title: 'Grow',
    description: 'Watch your net worth over time, estimated from your accounts.',
  },
  {
    id: 'understand',
    title: 'Understand',
    description: 'Plain-language summaries of what changed, so nothing surprises you.',
  },
]

/** Product shot demo values; Cash and Credit owed come from the hero visual so both always agree. */
export const landingShotKpis: { label: string; value: number }[] = [
  { label: 'Cash', value: landingNetWorthSummary.groupTotals.cash },
  { label: 'Spent this month', value: 2846 },
  { label: 'Left in budgets', value: 1154 },
  { label: 'Credit owed', value: landingNetWorthSummary.groupTotals.credit },
]

export const landingShotBudgets: LandingShotBudget[] = [
  { label: 'Groceries', amounts: '$412 / $600', percent: 69, status: 'ok' },
  { label: 'Dining out', amounts: '', percent: 88, status: 'warn', chip: 'On pace to go over' },
  { label: 'Transport', amounts: '$96 / $200', percent: 48, status: 'ok' },
]
