import { useNavigate } from 'react-router-dom'

import { useAuthenticatedSession } from '../context/AuthContext'

/** Account tab for security; password change and global sign-out are not available yet. */
export const AccountSecurity = () => {
  const navigate = useNavigate()
  const { signOutAndClearStoredSession } = useAuthenticatedSession()

  const handleLogout = async () => {
    // Navigate first so RequireAuth unmounts before the user becomes null, as the account menu does.
    navigate('/', { replace: true })
    await signOutAndClearStoredSession()
  }

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-950 dark:text-white">Security</h2>
      <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
        Password change and signing out of all devices are not available yet.
      </p>
      <button
        type="button"
        onClick={() => void handleLogout()}
        className="mt-4 min-h-11 md:min-h-9 px-4 rounded-xl border border-gray-300 dark:border-white/15 text-sm font-medium text-gray-800 dark:text-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300"
      >
        Log out
      </button>
    </div>
  )
}
