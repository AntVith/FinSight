import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuthenticatedSession } from '../../context/AuthContext'

interface Props {
  /** `dark` is the black closing section; it uses the accent-dark pairing. */
  tone?: 'light' | 'dark'
}

const PRIMARY_BASE =
  'inline-flex items-center justify-center rounded-full px-6 py-3 text-[17px] font-semibold transition hover:brightness-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600'

const PRIMARY_LIGHT = `${PRIMARY_BASE} bg-brand-600 text-white dark:bg-brand-400 dark:text-on-accent-dark dark:focus-visible:outline-brand-400`
const PRIMARY_DARK = `${PRIMARY_BASE} bg-brand-400 text-on-accent-dark focus-visible:outline-brand-400`

const LINK_LIGHT =
  'inline-flex items-center rounded-full px-2 py-3 text-[17px] font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:text-brand-400'
const LINK_DARK =
  'inline-flex items-center rounded-full px-2 py-3 text-[17px] font-semibold text-brand-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400'

/**
 * Landing actions. With demo credentials on the build the primary action opens the
 * demo through the existing session flow; without them the primary becomes sign-up.
 */
export const LandingCta = ({ tone = 'light' }: Props) => {
  const navigate = useNavigate()
  const { authenticatedUser, enterDemoSandboxSession, demoCredentialsConfiguredOnBuild } = useAuthenticatedSession()
  const [demoBusy, setDemoBusy] = useState(false)
  const [demoFailed, setDemoFailed] = useState(false)
  const dark = tone === 'dark'
  const primaryClass = dark ? PRIMARY_DARK : PRIMARY_LIGHT

  const handleTryDemo = async () => {
    setDemoFailed(false)
    setDemoBusy(true)
    try {
      await enterDemoSandboxSession()
      navigate('/dashboard', { replace: true })
    } catch {
      setDemoFailed(true)
    } finally {
      setDemoBusy(false)
    }
  }

  // A signed-in visitor keeps their session; the demo button would replace it.
  if (authenticatedUser) {
    return (
      <div className="flex items-center justify-center">
        <Link to="/dashboard" className={primaryClass}>
          Go to dashboard
        </Link>
      </div>
    )
  }

  return (
    <div>
      <div className="flex flex-col items-center justify-center gap-0.5 md:flex-row md:gap-3">
        {demoCredentialsConfiguredOnBuild ? (
          <>
            <button
              type="button"
              onClick={() => void handleTryDemo()}
              disabled={demoBusy}
              className={primaryClass}
            >
              {demoBusy ? 'Loading demo…' : 'Try the demo'}
            </button>
            <Link to="/register" className={dark ? LINK_DARK : LINK_LIGHT}>
              Create an account <span aria-hidden="true">&#8250;</span>
            </Link>
          </>
        ) : (
          <Link to="/register" className={primaryClass}>
            Create an account
          </Link>
        )}
      </div>
      {demoFailed && (
        <p role="alert" className={`mt-3 text-sm ${dark ? 'text-gray-300' : 'text-gray-600 dark:text-gray-400'}`}>
          Demo login is not available right now. Try again shortly.
        </p>
      )}
    </div>
  )
}
