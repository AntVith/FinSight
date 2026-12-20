import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

import { MD_AND_UP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery'

const tabs = [
  { label: 'Overview', to: '/dashboard', end: true },
  { label: 'Transactions', to: '/dashboard/transactions', end: false },
  { label: 'Accounts', to: '/dashboard/accounts', end: false },
  { label: 'Budgets', to: '/dashboard/budgets', end: false },
  { label: 'Learn', to: '/dashboard/learn', end: false },
] as const

interface Props {
  /** Right-aligned actions in the tab row, for example the Update data control. */
  children?: ReactNode
}

export const DashboardSubNav = ({ children }: Props) => {
  // Sticks under the Navbar (its height is fixed, see Navbar.tsx) and below its menus (z-40 under the navbar's z-50 wrapper).
  // Not rendered below md (rather than hidden with CSS) so the tabs leave the tab order; the mobile menu replaces them.
  const showTabStrip = useMediaQuery(MD_AND_UP_QUERY, true)
  const { pathname } = useLocation()
  // Lesson routes sit under Learn, so the startsWith match keeps the label correct there.
  const currentTab =
    tabs.find(({ to, end }) => (end ? pathname === to || pathname === `${to}/` : pathname.startsWith(to))) ?? tabs[0]

  return (
    <div className="sticky top-[73px] md:top-[65px] z-40 backdrop-blur-2xl backdrop-saturate-150 bg-white/85 dark:bg-[#0b0e1a]/85 border-b border-gray-200/60 dark:border-white/[0.07]">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-2">
        {showTabStrip && (
          <nav aria-label="Dashboard sections" className="flex gap-1">
            {tabs.map(({ label, to, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  [
                    'px-4 py-1.5 text-sm font-medium rounded-full transition-colors whitespace-nowrap',
                    isActive
                      ? 'bg-brand-600 text-white'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-black/5 dark:hover:bg-white/5',
                  ].join(' ')
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        )}
        {!showTabStrip && (
          <span
            data-testid="current-tab-label"
            className="shrink-0 px-4 py-1.5 text-sm font-medium rounded-full whitespace-nowrap bg-brand-600 text-white"
          >
            {currentTab.label}
          </span>
        )}
        {children && (
          <div className="flex min-w-0 items-center justify-end gap-3 ml-auto">{children}</div>
        )}
      </div>
    </div>
  )
}
