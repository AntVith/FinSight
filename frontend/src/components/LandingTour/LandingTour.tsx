import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

import { landingNetWorthDelta, landingNetWorthSummary, landingTourSteps } from '../../data/landingMock'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import type { LandingTourStepId } from '../../types'

const DESKTOP_QUERY = '(min-width: 768px)'

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const CHIP_BASE = 'ml-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold'
const CHIP_NEUTRAL = `${CHIP_BASE} bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200`
const CHIP_WARN = `${CHIP_BASE} bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200`
const CHIP_OVER = `${CHIP_BASE} bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-200`

interface BudgetLine {
  label: string
  chip: string
  chipClass: string
  amounts: string
  percent: number
  barClass: string
}

const BUDGET_LINES: BudgetLine[] = [
  { label: 'Groceries', chip: 'On track', chipClass: CHIP_NEUTRAL, amounts: '$412 / $600', percent: 69, barClass: 'bg-brand-600' },
  { label: 'Dining out', chip: 'On pace to go over', chipClass: CHIP_WARN, amounts: '$228 / $260', percent: 88, barClass: 'bg-amber-600' },
  { label: 'Entertainment', chip: 'Over by $12', chipClass: CHIP_OVER, amounts: '$112 / $100', percent: 100, barClass: 'bg-red-600' },
  { label: 'Transport', chip: 'On track', chipClass: CHIP_NEUTRAL, amounts: '$96 / $200', percent: 48, barClass: 'bg-brand-600' },
]

const SEARCH_ROWS = [
  { merchant: 'Corner Coffee', detail: 'Dec 16, Food and drink', amount: '$5.40' },
  { merchant: 'Bean Bar', detail: 'Dec 13, Food and drink', amount: '$7.25' },
  { merchant: 'Corner Coffee', detail: 'Dec 11, Food and drink', amount: '$5.40' },
  { merchant: 'Morning Roasters', detail: 'Dec 8, Food and drink', amount: '$12.80' },
  { merchant: 'Corner Coffee', detail: 'Dec 4, Food and drink', amount: '$5.40' },
]

const INSIGHT_CARDS = [
  { title: 'Dining out is up 22%.', body: 'You are on pace to pass your limit by about $40.' },
  { title: 'Groceries are steady.', body: 'Spending matches your three month average.' },
  { title: 'A new subscription appeared.', body: '$9.99 from Streamly on Dec 2.' },
]

const BANKS = [
  { name: 'Sample Bank', swatch: 'bg-gray-300 dark:bg-gray-600' },
  { name: 'Demo Credit Union', swatch: 'bg-gray-200 dark:bg-gray-700' },
  { name: 'Example Savings', swatch: 'bg-gray-400 dark:bg-gray-500' },
]

const DeviceFrame = ({ children, label }: { children: ReactNode; label: string }) => (
  <div
    role="group"
    aria-label={label}
    className="flex h-full flex-col overflow-hidden rounded-[22px] bg-white shadow-2xl ring-1 shadow-black/20 ring-black/5 dark:bg-gray-900 dark:ring-white/10"
  >
    <div aria-hidden="true" className="flex h-9 items-center gap-[7px] border-b border-gray-200 bg-gray-50 px-4 dark:border-gray-800 dark:bg-gray-950">
      <b className="h-[11px] w-[11px] rounded-full bg-gray-300 dark:bg-gray-700" />
      <b className="h-[11px] w-[11px] rounded-full bg-gray-300 dark:bg-gray-700" />
      <b className="h-[11px] w-[11px] rounded-full bg-gray-300 dark:bg-gray-700" />
    </div>
    <div className="flex-1 overflow-hidden bg-gray-50 p-5 text-left md:p-7 dark:bg-gray-950">{children}</div>
  </div>
)

const TourPanel = ({ id }: { id: LandingTourStepId }) => {
  if (id === 'connect') {
    return (
      <DeviceFrame label="Connect preview, an illustration of a bank picker">
        <div className="grid h-full place-items-center rounded-xl bg-black/35">
          <div className="w-[min(340px,92%)] rounded-2xl bg-white p-6 text-center shadow-2xl dark:bg-gray-900">
            <p className="text-xs text-gray-600 dark:text-gray-400">FinSight uses Plaid to link your account</p>
            <h4 className="mt-2.5 mb-1 text-[19px] font-semibold tracking-tight text-gray-900 dark:text-white">Choose your bank</h4>
            <p className="text-[13px] text-gray-600 dark:text-gray-400">Search from supported institutions</p>
            <ul className="mt-3 space-y-2 text-left">
              {BANKS.map((bank) => (
                <li key={bank.name} className="flex items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900 dark:border-gray-800 dark:text-white">
                  <span aria-hidden="true" className={`h-7 w-7 rounded-lg ${bank.swatch}`} />
                  {bank.name}
                </li>
              ))}
            </ul>
            <p className="mt-3 rounded-[10px] bg-brand-50 px-2.5 py-2 text-left text-xs text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
              Read-only access. FinSight cannot move money or change anything in your account.
            </p>
            <p className="mt-4 text-xs text-gray-600 dark:text-gray-400">Secured by Plaid</p>
          </div>
        </div>
      </DeviceFrame>
    )
  }
  if (id === 'plan') {
    return (
      <DeviceFrame label="Plan preview, budgets with status chips">
        <p className="text-[13px] text-gray-600 dark:text-gray-400">December budgets</p>
        <p className="mt-1 mb-5 text-[34px] font-bold tracking-tight text-gray-900 dark:text-white">$1,154 left</p>
        {BUDGET_LINES.map((line) => (
          <div key={line.label} className="mb-4 text-sm text-gray-900 dark:text-white">
            <div className="mb-1.5 flex justify-between">
              <span>
                {line.label}
                <span className={line.chipClass}>{line.chip}</span>
              </span>
              <span className="tabular-nums">{line.amounts}</span>
            </div>
            <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-gray-200 dark:bg-gray-800">
              <i className={`block h-full rounded ${line.barClass}`} style={{ width: `${line.percent}%` }} />
            </div>
          </div>
        ))}
      </DeviceFrame>
    )
  }
  if (id === 'search') {
    return (
      <DeviceFrame label="Search preview, a transaction list">
        <p className="mb-2 rounded-[10px] border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400">
          Search transactions: &quot;coffee&quot;
        </p>
        <ul>
          {SEARCH_ROWS.map((row, index) => (
            <li key={`${row.merchant}-${index}`} className="flex justify-between border-b border-gray-200 py-[11px] text-sm text-gray-900 dark:border-gray-800 dark:text-white">
              <span>
                {row.merchant}
                <small className="block text-xs text-gray-600 dark:text-gray-400">{row.detail}</small>
              </span>
              <span className="tabular-nums">{row.amount}</span>
            </li>
          ))}
        </ul>
      </DeviceFrame>
    )
  }
  if (id === 'grow') {
    return (
      <DeviceFrame label="Grow preview, a net worth line">
        <p className="text-[13px] text-gray-600 dark:text-gray-400">Net worth, estimated</p>
        <p className="text-[44px] font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">{usd.format(landingNetWorthSummary.netWorth)}</p>
        <p className="text-sm font-semibold text-gray-900 dark:text-white">
          <span aria-hidden="true" className="mr-1 text-[10px] text-brand-600">&#9650;</span>
          +{usd.format(landingNetWorthDelta)} over 6 months
        </p>
        <svg viewBox="0 0 600 260" className="mt-4 w-full text-brand-600 dark:text-brand-400" role="img" aria-label="Net worth line, six months">
          <defs>
            <linearGradient id="landing-tour-networth-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 200 C70 196 110 205 170 170 S260 160 320 130 S430 120 480 80 S560 50 600 40 V260 H0Z" fill="url(#landing-tour-networth-fill)" />
          <path d="M0 200 C70 196 110 205 170 170 S260 160 320 130 S430 120 480 80 S560 50 600 40" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="594" cy="40" r="6" fill="currentColor" />
        </svg>
      </DeviceFrame>
    )
  }
  return (
    <DeviceFrame label="Understand preview, plain-language summaries">
      <p className="mb-3 text-[13px] text-gray-600 dark:text-gray-400">This month</p>
      {INSIGHT_CARDS.map((card) => (
        <div key={card.title} className="mb-2.5 rounded-xl border border-gray-200 bg-white px-4 py-3.5 text-[15px] text-gray-900 dark:border-gray-800 dark:bg-gray-900 dark:text-white">
          <b className="block">{card.title}</b>
          {card.body}
        </div>
      ))}
      <p className="mt-3 text-xs text-gray-600 dark:text-gray-400">Summaries describe your data. They are not financial advice.</p>
    </DeviceFrame>
  )
}

/** Five-step product tour built from static demo markup: pinned stage on desktop, tabs on mobile. */
export const LandingTour = () => {
  const isDesktop = useMediaQuery(DESKTOP_QUERY, true)
  const reducedMotion = usePrefersReducedMotion()
  const [activeIndex, setActiveIndex] = useState(0)
  const sentinelRefs = useRef<(HTMLDivElement | null)[]>([])
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const activeStep = landingTourSteps[activeIndex]
  const transitionClass = reducedMotion ? '' : 'transition-all duration-500 ease-out'

  useEffect(() => {
    if (!isDesktop || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const index = Number((entry.target as HTMLElement).dataset.stepIndex)
          if (Number.isInteger(index)) setActiveIndex(index)
        }
      },
      { rootMargin: '-50% 0px -50% 0px', threshold: 0 },
    )
    for (const sentinel of sentinelRefs.current) if (sentinel) observer.observe(sentinel)
    return () => observer.disconnect()
  }, [isDesktop])

  const jumpToStep = (index: number) => {
    setActiveIndex(index)
    const sentinel = sentinelRefs.current[index]
    if (sentinel && typeof sentinel.scrollIntoView === 'function') {
      sentinel.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' })
    }
  }

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = landingTourSteps.length - 1
    let next = index
    if (event.key === 'ArrowRight') next = index === lastIndex ? 0 : index + 1
    else if (event.key === 'ArrowLeft') next = index === 0 ? lastIndex : index - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = lastIndex
    else return
    event.preventDefault()
    setActiveIndex(next)
    tabRefs.current[next]?.focus()
  }

  if (!isDesktop) {
    return (
      <section id="tour" aria-label="Product tour" className="bg-gray-50 px-5 py-[88px] dark:bg-gray-950">
        <p className="mb-1 text-sm font-semibold text-brand-700 dark:text-brand-300">What FinSight does</p>
        <div role="tablist" aria-label="Product tour steps" className="-mx-5 flex gap-2 overflow-x-auto px-5 pt-4 pb-1 [scrollbar-width:none]">
          {landingTourSteps.map((step, index) => {
            const selected = index === activeIndex
            return (
              <button
                key={step.id}
                ref={(element) => {
                  tabRefs.current[index] = element
                }}
                type="button"
                role="tab"
                id={`landing-tour-tab-${step.id}`}
                aria-selected={selected}
                aria-controls="landing-tour-tabpanel"
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveIndex(index)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`flex-none rounded-full border px-4 py-2 text-[15px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                  selected
                    ? 'border-brand-600 bg-brand-600 font-semibold text-white'
                    : 'border-gray-200 bg-white text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400'
                }`}
              >
                {step.title}
              </button>
            )
          })}
        </div>
        <div id="landing-tour-tabpanel" role="tabpanel" aria-labelledby={`landing-tour-tab-${activeStep.id}`} className="mt-6 text-left">
          <h3 className="text-[28px] leading-tight font-semibold tracking-tight text-gray-900 dark:text-white">{activeStep.title}</h3>
          <p className="mt-2 text-base text-gray-600 dark:text-gray-400">{activeStep.description}</p>
          <div className="mt-6 h-[440px]">
            <TourPanel id={activeStep.id} />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section id="tour" aria-label="Product tour" className="relative h-[640vh] bg-gray-50 dark:bg-gray-950">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col">
        {landingTourSteps.map((step, index) => (
          <div
            key={step.id}
            ref={(element) => {
              sentinelRefs.current[index] = element
            }}
            data-step-index={index}
            className="flex-1"
          />
        ))}
      </div>
      <div className="sticky top-[52px] mx-auto grid h-[calc(100vh-52px)] min-h-[640px] max-w-[1200px] grid-cols-[420px_1fr] items-center gap-16 px-10">
        <div className="text-left">
          <p className="mb-6 text-sm font-semibold text-brand-700 dark:text-brand-300">What FinSight does</p>
          <ol aria-label="Tour steps">
            {landingTourSteps.map((step, index) => {
              const active = index === activeIndex
              return (
                <li key={step.id} className="border-t border-gray-200 dark:border-gray-800">
                  <button
                    type="button"
                    aria-current={active ? 'step' : undefined}
                    onClick={() => jumpToStep(index)}
                    className={`block w-full py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${transitionClass} ${active ? 'opacity-100' : 'opacity-40 hover:opacity-70'}`}
                  >
                    <span className="block text-[34px] leading-[1.1] font-semibold tracking-tight text-gray-900 dark:text-white">{step.title}</span>
                    <span className={`grid ${transitionClass} ${active ? 'mt-2.5 grid-rows-[1fr]' : 'mt-0 grid-rows-[0fr]'}`}>
                      <span className="overflow-hidden text-[17px] text-gray-600 dark:text-gray-400">{step.description}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          <div aria-hidden="true" className="mt-5 flex gap-1.5">
            {landingTourSteps.map((step, index) => (
              <i key={step.id} data-filled={index <= activeIndex} className={`h-[3px] flex-1 rounded-sm ${index <= activeIndex ? 'bg-brand-600' : 'bg-gray-200 dark:bg-gray-800'}`} />
            ))}
          </div>
        </div>
        <div className="relative h-[560px]">
          {landingTourSteps.map((step, index) => {
            const active = index === activeIndex
            const motion = reducedMotion ? '' : 'transition-all duration-500 ease-out'
            const hiddenTransform = reducedMotion ? '' : 'translate-y-3 scale-[0.97]'
            return (
              <div
                key={step.id}
                data-active={active}
                aria-hidden={!active}
                inert={!active}
                className={`absolute inset-0 ${motion} ${active ? 'opacity-100' : `pointer-events-none opacity-0 ${hiddenTransform}`}`}
              >
                <TourPanel id={step.id} />
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
