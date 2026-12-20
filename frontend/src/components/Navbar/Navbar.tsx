import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

import { AccountMenu } from '../AccountMenu/AccountMenu'
import { MD_AND_UP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery'
import { MobileNavSheet } from '../MobileNavSheet/MobileNavSheet'
import type { MobileNavItem } from '../MobileNavSheet/MobileNavSheet'

interface NavbarShellSurfaceProperties {
  presentationVariant: 'marketing' | 'application'
  authenticatedUserMailbox?: string | null
  onTerminateSessionClicked?: () => void
}

const BrandSparklineGlyph = () => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M3 17l5-5 4 4 8-8" />
    <path d="M14 8h6v6" />
  </svg>
)

interface BrandWordmarkProps {
  homePath: string
}

const BrandWordmarkWithGlyph = ({ homePath }: BrandWordmarkProps) => (
  <Link to={homePath} className="group flex items-center gap-2.5">
    <span
      aria-hidden
      className="relative grid place-items-center w-9 h-9 rounded-xl text-white bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-700/30 ring-1 ring-white/15 transition-transform duration-300 group-hover:scale-[1.04]"
    >
      <BrandSparklineGlyph />
      <span className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-br from-white/25 to-transparent" />
    </span>
    <span className="flex items-baseline">
      <span className="text-xl font-semibold tracking-tight text-gray-950 dark:text-white">
        Fin
      </span>
      <span className="text-xl font-semibold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-brand-600 to-brand-800 dark:from-brand-300 dark:to-brand-400">
        Sight
      </span>
    </span>
  </Link>
)

const dashboardSheetItems: MobileNavItem[] = [
  { label: 'Overview', to: '/dashboard', end: true },
  { label: 'Transactions', to: '/dashboard/transactions' },
  { label: 'Budgets', to: '/dashboard/budgets' },
  { label: 'Learn', to: '/dashboard/learn' },
  { label: 'Connect bank', to: '/connect', secondary: true },
]

const marketingSheetItems: MobileNavItem[] = [
  { label: 'What it does', to: '/#what-it-does' },
  { label: 'Security', to: '/#security' },
  { label: 'Questions', to: '/#questions' },
  { label: 'Sign in', to: '/login', trackCurrent: false },
]

type OverlayKind = 'account' | 'menu'

const applicationNavLinkClassResolver = ({ isActive }: { isActive: boolean }): string =>
  [
    'relative text-sm font-medium px-3 py-2 rounded-lg transition-colors',
    isActive
      ? 'text-brand-700 dark:text-white bg-brand-600/10 dark:bg-gradient-to-r dark:from-brand-600/30 dark:to-brand-400/20 ring-1 ring-brand-600/15 dark:ring-brand-400/30 shadow-sm shadow-brand-700/5'
      : 'text-gray-600 dark:text-gray-300 hover:text-gray-950 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5',
  ].join(' ')

export const Navbar = ({
  presentationVariant,
  authenticatedUserMailbox,
  onTerminateSessionClicked,
}: NavbarShellSurfaceProperties) => {
  // One overlay at a time: the account menu and the mobile sheet share this slot.
  const isDesktopViewport = useMediaQuery(MD_AND_UP_QUERY, true)
  const [activeOverlay, setActiveOverlay] = useState<OverlayKind | null>(null)
  // The landing page is public but must still reflect an active session.
  const isSignedIn = Boolean(authenticatedUserMailbox)
  const visibleMarketingItems = isSignedIn
    ? marketingSheetItems.filter((item) => item.to !== '/login')
    : marketingSheetItems
  const overlayOpenChangeHandler = (kind: OverlayKind) => (open: boolean) =>
    setActiveOverlay((current) => (open ? kind : current === kind ? null : current))

  return (
  <header className="relative z-10">
    {/* Fixed bar height (72px below md, 64px from md, plus the 1px border): DashboardSubNav sticks at these offsets. */}
    <div className="relative z-30 backdrop-blur-2xl backdrop-saturate-150 bg-white/85 dark:bg-[#0b0e1a]/85 border-b border-gray-200/60 dark:border-white/[0.07] shadow-[0_1px_0_0_rgb(255_255_255_/_0.04)_inset]">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 h-[72px] md:h-16">
        <div className="flex items-center gap-1.5">
          <MobileNavSheet
            items={presentationVariant === 'marketing' ? visibleMarketingItems : dashboardSheetItems}
            ariaLabel={presentationVariant === 'marketing' ? 'Site' : 'Dashboard sections'}
            roomy={presentationVariant === 'marketing'}
            open={activeOverlay === 'menu'}
            onOpenChange={overlayOpenChangeHandler('menu')}
          />
          <BrandWordmarkWithGlyph homePath={authenticatedUserMailbox ? '/dashboard' : '/'} />
        </div>

        <div className="flex items-center gap-2">
          {presentationVariant === 'marketing' && (
            <>
              {isDesktopViewport && (
                <nav aria-label="Primary" className="flex items-center gap-1">
                  {visibleMarketingItems.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="text-sm font-medium text-gray-600 dark:text-gray-300 px-3 py-2 rounded-lg hover:text-gray-950 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-brand-600"
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              )}
              <Link
                to={isSignedIn ? '/dashboard' : '/register'}
                className="text-sm font-semibold rounded-full px-4 py-2 text-white bg-brand-600 dark:bg-brand-400 dark:text-on-accent-dark hover:brightness-95 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                {isSignedIn ? 'Dashboard' : 'Get started'}
              </Link>
            </>
          )}

          {presentationVariant === 'application' && (
            <>
              <div className="hidden md:flex items-center gap-1 mr-2">
                <NavLink to="/dashboard" className={applicationNavLinkClassResolver}>
                  Dashboard
                </NavLink>
                <NavLink to="/connect" className={applicationNavLinkClassResolver}>
                  Connect bank
                </NavLink>
              </div>

              {authenticatedUserMailbox && (
                <AccountMenu
                  email={authenticatedUserMailbox}
                  onLogout={() => onTerminateSessionClicked?.()}
                  open={activeOverlay === 'account'}
                  onOpenChange={overlayOpenChangeHandler('account')}
                />
              )}
            </>
          )}
        </div>
      </div>
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-brand-500/40 to-transparent"
      />
    </div>
  </header>
  )
}
