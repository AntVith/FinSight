import { Outlet } from 'react-router-dom'

import { AccountTabs } from '../components/AccountTabs/AccountTabs'
import { useAuthenticatedSession } from '../context/AuthContext'

/** Layout for every /account page: themed page surface, header, tab rail, and the active tab outlet. */
export const Account = () => {
  const { authenticatedUser } = useAuthenticatedSession()

  return (
    // The page owns its background like Dashboard does; the body has none, so without it dark-mode text sits on white.
    <div data-testid="account-surface" className="min-h-screen bg-slate-50 dark:bg-gray-950">
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <header className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-gray-950 dark:text-white">Account</h1>
          {authenticatedUser && (
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 truncate">{authenticatedUser.email}</p>
          )}
        </header>
        <div className="flex flex-col md:flex-row gap-6 md:gap-10">
          <AccountTabs />
          <section className="min-w-0 flex-1">
            <Outlet />
          </section>
        </div>
      </main>
    </div>
  )
}
