import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'

import { useFocusTrap } from '../../hooks/useFocusTrap'
import { MD_AND_UP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery'
import { useScrollLock } from '../../hooks/useScrollLock'

export interface MobileNavItem {
  label: string
  to: string
  /** Match the path exactly when deciding the current page (the dashboard index). */
  end?: boolean
  /** Muted row below a divider, for destinations that are not a section of the page set. */
  secondary?: boolean
  /** Hash targets and other in-page anchors never take the current-page style. */
  trackCurrent?: boolean
}

interface Props {
  items: MobileNavItem[]
  /** Accessible name of the sheet's nav landmark. */
  ariaLabel: string
  /** Larger rows for marketing surfaces. */
  roomy?: boolean
  /** Controlled open state; the Navbar uses it so only one overlay is open at a time. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

const MenuGlyph = ({ isOpen }: { isOpen: boolean }) => (
  <svg
    viewBox="0 0 24 24"
    width="22"
    height="22"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden
  >
    {isOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
  </svg>
)

const pathOf = (target: string): string => target.split('#')[0] || '/'

const isCurrentItem = (item: MobileNavItem, pathname: string): boolean => {
  if (item.trackCurrent === false || item.to.includes('#')) return false
  const target = pathOf(item.to)
  return item.end ? pathname === target : pathname === target || pathname.startsWith(`${target}/`)
}

export const MobileNavSheet = ({ items, ariaLabel, roomy = false, open, onOpenChange }: Props) => {
  const isDesktopViewport = useMediaQuery(MD_AND_UP_QUERY, true)
  const { pathname } = useLocation()
  const [internalOpen, setInternalOpen] = useState(false)
  const isOpen = (open ?? internalOpen) && !isDesktopViewport

  const sheetId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const sheetRef = useRef<HTMLElement>(null)
  const previousPathname = useRef(pathname)

  const setOpen = (next: boolean) => {
    setInternalOpen(next)
    onOpenChange?.(next)
  }

  const closeAndReturnFocus = () => {
    setOpen(false)
    buttonRef.current?.focus()
  }

  useFocusTrap(rootRef, isOpen)
  useScrollLock(isOpen)

  useEffect(() => {
    if (!isOpen) return
    const currentLink = sheetRef.current?.querySelector<HTMLElement>('[aria-current="page"]')
    const firstLink = sheetRef.current?.querySelector<HTMLElement>('a')
    ;(currentLink ?? firstLink)?.focus()
  }, [isOpen])

  useEffect(() => {
    if (previousPathname.current === pathname) return
    previousPathname.current = pathname
    setInternalOpen(false)
    onOpenChange?.(false)
  }, [pathname, onOpenChange])

  // Reset during render (not in an effect) so a later shrink does not resurrect a stale open state.
  if (isDesktopViewport && internalOpen) setInternalOpen(false)

  useEffect(() => {
    if (isDesktopViewport) onOpenChange?.(false)
  }, [isDesktopViewport, onOpenChange])

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setInternalOpen(false)
      onOpenChange?.(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onOpenChange])

  if (isDesktopViewport) return null

  const rowSizing = roomy ? 'min-h-[52px] text-lg' : 'min-h-12 text-[17px]'
  const primaryItems = items.filter((item) => !item.secondary)
  const secondaryItems = items.filter((item) => item.secondary)

  const renderRow = (item: MobileNavItem) => {
    const current = isCurrentItem(item, pathname)
    const className = [
      'flex items-center w-full px-4 rounded-xl font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300',
      rowSizing,
      current
        ? 'bg-brand-600 text-white'
        : item.secondary
          ? 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10'
          : 'text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-white/10',
    ].join(' ')
    // Route links move focus to the destination (the dashboard focuses its heading); anchors stay on the page.
    const handleAnchorChosen = () => closeAndReturnFocus()
    const handleLinkChosen = () => setOpen(false)

    return (
      <li key={item.label}>
        {item.to.includes('#') ? (
          <a href={item.to} onClick={handleAnchorChosen} className={className}>
            {item.label}
          </a>
        ) : (
          <Link
            to={item.to}
            state={{ focusHeading: true }}
            onClick={handleLinkChosen}
            aria-current={current ? 'page' : undefined}
            className={className}
          >
            {item.label}
          </Link>
        )}
      </li>
    )
  }

  return (
    <div ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        aria-label="Menu"
        aria-expanded={isOpen}
        aria-controls={sheetId}
        onClick={() => setOpen(!isOpen)}
        className="grid place-items-center w-11 h-11 -ml-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-black/5 dark:hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300 transition-colors"
      >
        <MenuGlyph isOpen={isOpen} />
      </button>

      {isOpen &&
        createPortal(
          <div
            data-testid="mobile-nav-scrim"
            onClick={closeAndReturnFocus}
            className="fixed inset-0 z-40 bg-black/45"
          />,
          document.body
        )}

      <nav
        ref={sheetRef}
        id={sheetId}
        aria-label={ariaLabel}
        hidden={!isOpen}
        className="absolute inset-x-0 top-full z-10 rounded-b-[20px] border-b border-gray-200/60 dark:border-white/[0.07] bg-white dark:bg-gray-900 px-3 pb-4 pt-2 shadow-xl shadow-black/15"
      >
        <ul className="space-y-1">{primaryItems.map(renderRow)}</ul>
        {secondaryItems.length > 0 && (
          <ul className="mt-2 space-y-1 border-t border-gray-100 dark:border-white/10 pt-2">
            {secondaryItems.map(renderRow)}
          </ul>
        )}
      </nav>
    </div>
  )
}
