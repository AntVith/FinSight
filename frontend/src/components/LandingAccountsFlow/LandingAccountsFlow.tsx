import type { ReactNode } from 'react'

import {
  landingAccountGroups,
  landingFlowCaption,
  landingFlowFinePrint,
  landingNetWorthDelta,
  landingNetWorthSummary,
} from '../../data/landingMock'
import type { LandingAccountGroupId } from '../../types'

interface Props {
  className?: string
}

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const GROUP_ICONS: Record<LandingAccountGroupId, ReactNode> = {
  cash: <path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18" />,
  investments: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  credit: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M3 10h18" />
    </>
  ),
  loans: <path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7" />,
}

const WIRE_CLASSES =
  'fill-none stroke-brand-600 dark:stroke-brand-400 stroke-[1.5] [stroke-dasharray:4_5] motion-safe:animate-pulse'

/** Hero visual: linked account groups feeding one FinSight net worth card. Static demo data. */
export const LandingAccountsFlow = ({ className }: Props) => {
  const { groupTotals, owned, owed, netWorth } = landingNetWorthSummary

  return (
    <div className={['text-left', className].filter(Boolean).join(' ')}>
      <div
        role="img"
        aria-label="Linked cash, investment, credit, and loan accounts flow into one FinSight view showing net worth, assets, and debts"
        className="mx-auto grid max-w-[860px] grid-cols-1 items-center justify-center gap-y-1 px-5 md:grid-cols-[320px_110px_340px] md:gap-y-0 md:px-6"
      >
        <div className="grid grid-cols-2 gap-3 md:block md:space-y-3">
          {landingAccountGroups.map((group) => (
            <div
              key={group.id}
              className="rounded-[14px] border border-gray-200 bg-white px-3 py-3 shadow-sm md:px-4 dark:border-gray-800 dark:bg-gray-900"
            >
              <div className="flex flex-wrap items-center gap-x-2.5 md:flex-nowrap text-[13px] font-semibold text-gray-900 dark:text-white">
                <span
                  aria-hidden="true"
                  className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-lg bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {GROUP_ICONS[group.id]}
                  </svg>
                </span>
                <span>{group.label}</span>
                <em className="ml-auto text-sm font-semibold not-italic tabular-nums max-md:order-last max-md:ml-0 max-md:mt-0.5 max-md:w-full max-md:text-[17px]">
                  {usd.format(groupTotals[group.id])}
                </em>
              </div>
              {group.accounts.map((account) => (
                <div
                  key={account.name}
                  className="mt-1 flex justify-between gap-2 text-xs leading-[18px] text-gray-600 md:pl-9 md:text-[13px] dark:text-gray-400"
                >
                  <span>{account.name}</span>
                  <span className="tabular-nums">{usd.format(account.balance)}</span>
                </div>
              ))}
            </div>
          ))}
        </div>

        <svg
          aria-hidden="true"
          viewBox="0 0 110 398"
          preserveAspectRatio="none"
          className="hidden h-[398px] w-full md:block"
        >
          <path className={WIRE_CLASSES} d="M0 48 C55 48 55 199 110 199" />
          <path className={WIRE_CLASSES} d="M0 156 C55 156 55 199 110 199" />
          <path className={WIRE_CLASSES} d="M0 253 C55 253 55 199 110 199" />
          <path className={WIRE_CLASSES} d="M0 350 C55 350 55 199 110 199" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 200 40" className="mx-auto h-10 w-48 md:hidden">
          <path className={WIRE_CLASSES} d="M50 0 C50 20 100 20 100 40" />
          <path className={WIRE_CLASSES} d="M150 0 C150 20 100 20 100 40" />
        </svg>

        <div className="rounded-[20px] bg-white p-5 shadow-2xl ring-1 shadow-black/20 ring-black/5 dark:bg-gray-900 dark:ring-white/10">
          <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-400">
            <span className="flex items-center gap-1.5 text-sm font-bold text-gray-900 dark:text-white">
              <span aria-hidden="true" className="h-4 w-4 rounded-[5px] bg-brand-600" />
              FinSight
            </span>
            <span>Updated 9:41 AM</span>
          </div>
          <p className="mt-3.5 text-xs text-gray-600 dark:text-gray-400">Net worth</p>
          <p className="text-[34px] font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
            {usd.format(netWorth)}
          </p>
          <p className="text-[13px] font-semibold text-gray-900 dark:text-white">
            <span aria-hidden="true" className="mr-1 align-[1px] text-[10px] text-brand-600">
              &#9650;
            </span>
            +{usd.format(landingNetWorthDelta)}
          </p>
          <svg
            aria-hidden="true"
            viewBox="0 0 300 70"
            className="mt-1.5 w-full text-brand-600 dark:text-brand-400"
          >
            <path
              d="M0 56 C40 54 60 58 90 44 S150 38 180 30 S250 18 300 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="296" cy="8" r="4" fill="currentColor" />
          </svg>
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-gray-200 pt-3 text-xs text-gray-600 dark:border-gray-800 dark:text-gray-400">
            <div>
              What you own
              <b className="mt-0.5 block text-base tracking-tight text-gray-900 tabular-nums dark:text-white">
                {usd.format(owned)}
              </b>
            </div>
            <div>
              What you owe
              <b className="mt-0.5 block text-base tracking-tight text-gray-900 tabular-nums dark:text-white">
                {usd.format(owed)}
              </b>
            </div>
          </div>
          <span className="mt-3.5 inline-block rounded-full bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white">
            Update data
          </span>
        </div>
      </div>
      <p className="mx-auto mt-7 max-w-[640px] text-center text-[19px] tracking-tight text-gray-600 dark:text-gray-400">
        {landingFlowCaption}
      </p>
      <p className="mx-auto mt-2.5 max-w-[620px] text-center text-[13px] leading-[1.45] text-gray-600 dark:text-gray-400">
        {landingFlowFinePrint}
      </p>
    </div>
  )
}
