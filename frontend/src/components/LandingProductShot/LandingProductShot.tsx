import {
  landingNetWorthDelta,
  landingNetWorthSummary,
  landingShotBudgets,
  landingShotKpis,
} from '../../data/landingMock'
import type { LandingBudgetStatus } from '../../types'

interface Props {
  className?: string
}

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const BAR_CLASSES: Record<LandingBudgetStatus, string> = {
  ok: 'bg-brand-600 dark:bg-brand-400',
  warn: 'bg-status-warn-bar',
  over: 'bg-status-over-bar',
}

const CARD = 'rounded-[14px] border border-gray-200 bg-white p-3 md:p-4 dark:border-gray-800 dark:bg-gray-900'

/** Framed product shot of the Overview built from fixed demo values. No API calls. */
export const LandingProductShot = ({ className }: Props) => (
  <div
    className={[
      'overflow-hidden rounded-[18px] bg-white text-left shadow-[0_24px_60px_-16px_rgba(0,0,0,0.28)] ring-1 ring-black/5 md:rounded-[22px] md:shadow-[0_40px_100px_-20px_rgba(0,0,0,0.25)] dark:bg-gray-900 dark:ring-white/10',
      className,
    ]
      .filter(Boolean)
      .join(' ')}
  >
    <div
      aria-hidden="true"
      className="hidden h-9 items-center gap-[7px] border-b border-gray-200 bg-gray-100 px-4 md:flex dark:border-gray-800 dark:bg-gray-950"
    >
      <b className="h-[11px] w-[11px] rounded-full bg-gray-300 dark:bg-gray-700" />
      <b className="h-[11px] w-[11px] rounded-full bg-gray-300 dark:bg-gray-700" />
      <b className="h-[11px] w-[11px] rounded-full bg-gray-300 dark:bg-gray-700" />
    </div>
    <div className="bg-gray-50 p-3.5 md:p-7 dark:bg-gray-950">
      <dl className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
        {landingShotKpis.map((kpi) => (
          <div key={kpi.label} className={CARD}>
            <dt className="text-xs text-gray-600 dark:text-gray-400">{kpi.label}</dt>
            <dd className="text-xl font-semibold tracking-tight text-gray-900 tabular-nums md:text-2xl dark:text-white">
              {usd.format(kpi.value)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-2 grid gap-2 md:mt-3 md:grid-cols-[1.4fr_1fr] md:gap-3">
        <div className={CARD}>
          <p className="text-xs text-gray-600 dark:text-gray-400">Net worth</p>
          <p>
            <span className="text-[26px] font-semibold tracking-tight text-gray-900 tabular-nums md:text-[30px] dark:text-white">
              {usd.format(landingNetWorthSummary.netWorth)}
            </span>{' '}
            <span className="text-xs font-semibold text-gray-900 md:text-[13px] dark:text-white">
              <span aria-hidden="true" className="mr-0.5 text-[10px] text-brand-700 dark:text-brand-400">
                &#9650;
              </span>
              +{usd.format(landingNetWorthDelta)} in 6 months
            </span>
          </p>
          <svg
            viewBox="0 0 560 150"
            className="mt-2 w-full text-brand-600 dark:text-brand-400"
            role="img"
            aria-label="Net worth rising over six months"
          >
            <defs>
              <linearGradient id="landing-shot-networth-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="currentColor" stopOpacity="0.2" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 120 C60 112 100 118 150 100 S240 90 290 78 S400 70 450 48 S520 30 560 24 V150 H0Z"
              fill="url(#landing-shot-networth-fill)"
            />
            <path
              d="M0 120 C60 112 100 118 150 100 S240 90 290 78 S400 70 450 48 S520 30 560 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="556" cy="24" r="5" fill="currentColor" />
          </svg>
        </div>
        <div className={CARD}>
          <p className="mb-3 text-xs text-gray-600 dark:text-gray-400">Budgets</p>
          {landingShotBudgets.map((budget) => (
            <div key={budget.label} className="mb-3.5 text-sm text-gray-900 last:mb-0 dark:text-white">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span>{budget.label}</span>
                {budget.chip ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      budget.status === 'over'
                        ? 'bg-status-over-bg text-status-over-ink'
                        : 'bg-status-warn-bg text-status-warn-ink'
                    }`}
                  >
                    {budget.chip}
                  </span>
                ) : (
                  <span className="tabular-nums">{budget.amounts}</span>
                )}
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-gray-200 dark:bg-gray-800">
                <i className={`block h-full rounded ${BAR_CLASSES[budget.status]}`} style={{ width: `${budget.percent}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
)
