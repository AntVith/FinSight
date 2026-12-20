import { useContext, useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'

import { LearnContext } from '../../context/LearnContext'
import { LEVELS } from '../../utils/learnLevels'
import { LevelIcon } from '../LevelIcon/LevelIcon'

interface Props {
  email: string
  onLogout: () => void
  /** Controlled open state; the Navbar uses it so only one overlay is open at a time. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

const UserGlyph = ({ size = 18 }: { size?: number }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
  </svg>
)

const LogoutGlyph = () => (
  <svg
    viewBox="0 0 24 24"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5M21 12H9" />
  </svg>
)

export const AccountMenu = ({ email, onLogout, open, onOpenChange }: Props) => {
  const [internalOpen, setInternalOpen] = useState(false)
  const isOpen = open ?? internalOpen
  const setOpen = (next: boolean) => {
    setInternalOpen(next)
    onOpenChange?.(next)
  }

  // Read the context directly: the Navbar renders outside LearnProvider on some routes, and the icon is optional.
  const learn = useContext(LearnContext)
  const level = learn?.status === 'ready' ? learn.levelProgress.level : LEVELS[0]

  const menuId = useId()
  const levelNameId = useId()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const menuItems = (): HTMLElement[] =>
    Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])

  useEffect(() => {
    if (isOpen) menuItems()[0]?.focus()
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return undefined

    const handleDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setInternalOpen(false)
        onOpenChange?.(false)
        buttonRef.current?.focus()
      } else if (event.key === 'Tab') {
        setInternalOpen(false)
        onOpenChange?.(false)
      }
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setInternalOpen(false)
        onOpenChange?.(false)
      }
    }

    document.addEventListener('keydown', handleDocumentKeyDown)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleDocumentKeyDown)
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [isOpen, onOpenChange])

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = menuItems()
    if (items.length === 0) return
    const currentIndex = items.indexOf(document.activeElement as HTMLElement)
    let nextIndex: number | null = null
    if (event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % items.length
    else if (event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + items.length) % items.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = items.length - 1
    if (nextIndex === null) return
    event.preventDefault()
    items[nextIndex].focus()
  }

  const handleLogoutChosen = () => {
    setOpen(false)
    buttonRef.current?.focus()
    onLogout()
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-describedby={levelNameId}
        onClick={() => setOpen(!isOpen)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !isOpen) {
            event.preventDefault()
            setOpen(true)
          }
        }}
        className="group grid place-items-center w-11 h-11 md:w-9 md:h-9 rounded-full focus:outline-none"
      >
        <span className="grid place-items-center w-9 h-9 rounded-full bg-white dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-white/10 group-hover:bg-gray-50 dark:group-hover:bg-gray-800 group-focus-visible:ring-2 group-focus-visible:ring-brand-700 group-focus-visible:ring-offset-2 dark:group-focus-visible:ring-brand-300 dark:group-focus-visible:ring-offset-gray-950 transition-colors">
          <LevelIcon levelId={level.id} size={28} />
        </span>
        <span id={levelNameId} className="sr-only">
          {`Learn level: ${level.name}`}
        </span>
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Account menu"
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 top-full mt-2 w-[264px] md:w-64 rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-gray-900 p-1.5 shadow-xl shadow-black/10 z-50"
        >
          <p
            title={email}
            className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400 truncate border-b border-gray-100 dark:border-white/10 mb-1"
          >
            {email}
          </p>
          <Link
            to="/account"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 min-h-11 md:min-h-9 px-3 rounded-xl text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300"
          >
            <UserGlyph size={16} />
            Account
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={handleLogoutChosen}
            className="flex w-full items-center gap-2.5 min-h-11 md:min-h-9 px-3 rounded-xl text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300"
          >
            <LogoutGlyph />
            Log out
          </button>
        </div>
      )}
    </div>
  )
}
