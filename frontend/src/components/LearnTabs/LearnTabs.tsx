import { useEffect, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

import { panelId, tabId } from '../../utils/learnTabs'

export interface LearnTabItem {
  slug: string
  label: string
  /** Decorative lead and trailing content, for example a ring or a level badge. */
  lead?: ReactNode
  trail?: ReactNode
  /** Plain text exposed to assistive tech, for example "4 of 6 completed". */
  srText?: string
}

interface Props {
  tabs: LearnTabItem[]
  selected: string
  onSelect: (slug: string) => void
}

/** LearnTabs is an underline-style ARIA tab strip with roving tabindex and automatic activation. */
export const LearnTabs = ({ tabs, selected, onSelect }: Props) => {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})
  const listRef = useRef<HTMLDivElement | null>(null)

  // Keep the selected tab visible when the strip scrolls sideways on narrow screens.
  useEffect(() => {
    const list = listRef.current
    const tab = refs.current[selected]
    if (!list || !tab || typeof list.scrollTo !== 'function') return
    list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2 })
  }, [selected])

  const move = (index: number) => {
    const target = tabs[(index + tabs.length) % tabs.length]
    onSelect(target.slug)
    refs.current[target.slug]?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const keyTargets: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: tabs.length - 1,
    }
    if (!(event.key in keyTargets)) return
    event.preventDefault()
    move(keyTargets[event.key])
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Learn sections"
      className="relative flex w-full max-w-full gap-1 overflow-x-auto border-b border-slate-200 dark:border-white/10 [scrollbar-width:none]"
    >
      {tabs.map((tab, index) => {
        const isSelected = tab.slug === selected
        return (
          <button
            key={tab.slug}
            ref={(node) => {
              refs.current[tab.slug] = node
            }}
            type="button"
            role="tab"
            id={tabId(tab.slug)}
            aria-selected={isSelected}
            aria-controls={panelId(tab.slug)}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(tab.slug)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`-mb-px flex min-h-14 min-w-24 shrink-0 items-center gap-2.5 border-b-[3px] px-4 text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${
              isSelected
                ? 'border-emerald-500 font-semibold text-slate-900 dark:text-white'
                : 'border-transparent text-slate-600 hover:bg-slate-50 dark:text-gray-400 dark:hover:bg-gray-800/60'
            }`}
          >
            {tab.lead && (
              <span aria-hidden="true" className="contents">
                {tab.lead}
              </span>
            )}
            <span>{tab.label}</span>
            {tab.trail}
            {tab.srText && <span className="sr-only">{tab.srText}</span>}
          </button>
        )
      })}
    </div>
  )
}
