import { Link, NavLink, useLocation } from 'react-router-dom'

interface TabEntry {
  label: string
  to: string
  end?: boolean
}

const accountTabEntries: TabEntry[] = [
  { label: 'General', to: '/account', end: true },
  { label: 'Linked banks', to: '/account/banks' },
  { label: 'Appearance', to: '/account/appearance' },
  { label: 'Privacy and consents', to: '/account/privacy' },
  { label: 'Security', to: '/account/security' },
]

const tabClassResolver = ({ isActive }: { isActive: boolean }): string =>
  [
    'flex items-center min-h-11 md:min-h-9 px-3 rounded-xl text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300',
    isActive
      ? 'text-brand-700 dark:text-white bg-brand-600/10 dark:bg-brand-400/20'
      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10',
  ].join(' ')

/** Vertical tab rail on desktop; below md the list shows on /account and tab pages show a back link instead. */
export const AccountTabs = () => {
  const isAccountRoot = useLocation().pathname.replace(/\/+$/, '') === '/account'

  return (
    <>
      {!isAccountRoot && (
        <Link
          to="/account"
          className="md:hidden inline-flex items-center min-h-11 mb-2 text-sm font-medium text-brand-700 dark:text-brand-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300 rounded-lg"
        >
          Back to account
        </Link>
      )}
      <nav
        aria-label="Account sections"
        className={`${isAccountRoot ? 'block' : 'hidden md:block'} md:w-56 md:shrink-0`}
      >
        <ul className="flex flex-col gap-1">
          {accountTabEntries.map((tab) => (
            <li key={tab.to}>
              <NavLink to={tab.to} end={tab.end} className={tabClassResolver}>
                {tab.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  )
}
