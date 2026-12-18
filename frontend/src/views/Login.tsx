import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { PhoneCodeStep } from '../components/PhoneCodeStep/PhoneCodeStep'
import { WRONG_CODE_MESSAGE } from '../components/PhoneCodeStep/phoneCodeCopy'
import { useAuthenticatedSession } from '../context/AuthContext'
import type { ChallengeResponse } from '../types'
import { sanitizePostAuthReturnPath } from '../utils/sanitizeReturnPath'

export const Login = () => {
  const navigate = useNavigate()
  const [returnTargetSearchParameters] = useSearchParams()

  const {
    signInWithPassword,
    verifyLoginCode,
    verifySignupCode,
    resendCode,
    clearPendingChallenge,
    enterDemoSandboxSession,
    demoCredentialsConfiguredOnBuild,
  } = useAuthenticatedSession()

  const [credentialMailbox, setCredentialMailbox] = useState('')
  const [credentialPasswordPlaintext, setCredentialPasswordPlaintext] = useState('')
  const [formSubmissionBusy, setFormSubmissionBusy] = useState(false)
  const [demoShortcutBusy, setDemoShortcutBusy] = useState(false)
  const [credentialRejectionExplanation, setCredentialRejectionExplanation] = useState<
    string | null
  >(null)

  const [openChallenge, setOpenChallenge] = useState<ChallengeResponse | null>(null)
  const [codeVerificationBusy, setCodeVerificationBusy] = useState(false)
  const [codeFailureExplanation, setCodeFailureExplanation] = useState<string | null>(null)

  const encodedReturnTargetFragment = returnTargetSearchParameters.get('returnTo')
  const resolvedPostAuthDestination = sanitizePostAuthReturnPath(encodedReturnTargetFragment)

  const handleAuthenticateExistingMember = async (event: FormEvent) => {
    event.preventDefault()
    setCredentialRejectionExplanation(null)

    try {
      setFormSubmissionBusy(true)
      const loginOutcome = await signInWithPassword({
        email: credentialMailbox.trim(),
        password: credentialPasswordPlaintext,
      })
      if (loginOutcome.status === 'challenge_required') {
        setOpenChallenge(loginOutcome)
        return
      }
      navigate(resolvedPostAuthDestination, { replace: true })
    } catch {
      setCredentialRejectionExplanation('Email or password is incorrect. Please try again.')
    } finally {
      setFormSubmissionBusy(false)
    }
  }

  const handleSubmitCode = async (code: string) => {
    if (!openChallenge) return
    setCodeFailureExplanation(null)
    setCodeVerificationBusy(true)
    try {
      // An unverified signup resumed at login confirms the phone; otherwise it is the login factor.
      if (openChallenge.purpose === 'signup') {
        await verifySignupCode(code)
      } else {
        await verifyLoginCode(code)
      }
      navigate(resolvedPostAuthDestination, { replace: true })
    } catch {
      setCodeFailureExplanation(WRONG_CODE_MESSAGE)
    } finally {
      setCodeVerificationBusy(false)
    }
  }

  const handleResendCode = async (): Promise<number> => {
    setCodeFailureExplanation(null)
    try {
      const refreshedChallenge = await resendCode()
      setOpenChallenge(refreshedChallenge)
      return refreshedChallenge.resend_available_in_seconds
    } catch (failure) {
      setCodeFailureExplanation('We could not send a new code. Try again shortly.')
      throw failure
    }
  }

  const handleBackToSignIn = () => {
    clearPendingChallenge()
    setOpenChallenge(null)
    setCodeFailureExplanation(null)
    setCredentialPasswordPlaintext('')
  }

  const handleDemoShortcutFromLogin = async () => {
    setCredentialRejectionExplanation(null)
    try {
      setDemoShortcutBusy(true)
      await enterDemoSandboxSession()
      navigate('/dashboard', { replace: true })
    } catch {
      setCredentialRejectionExplanation('Demo login is not available right now. Try again shortly.')
    } finally {
      setDemoShortcutBusy(false)
    }
  }

  return (
    <main className="min-h-[calc(100vh-73px)] flex items-center justify-center px-4 py-14 bg-gray-50 dark:bg-gray-950">
      <section className="w-full max-w-md bg-white dark:bg-black/40 backdrop-blur-xl rounded-[1.9rem] border border-gray-100 dark:border-gray-900 p-10 shadow-[0_40px_60px_-20px_rgb(11_114_133_/_0.45)]">
        <header className="mb-10 text-center">
          <p className="text-xs uppercase tracking-[0.35em] text-brand-700 dark:text-brand-300 mb-3">
            Welcome back
          </p>
          <h1 className="text-3xl font-semibold tracking-tighter text-gray-950 dark:text-white">
            Sign in
          </h1>
        </header>

        {openChallenge && (
          <div className="space-y-6">
            <PhoneCodeStep
              maskedPhone={openChallenge.masked_phone}
              resendCooldownSeconds={openChallenge.resend_available_in_seconds}
              loading={codeVerificationBusy}
              errorMessage={codeFailureExplanation}
              onSubmit={handleSubmitCode}
              onResend={handleResendCode}
            />
            <button
              type="button"
              className="w-full text-sm text-gray-500 dark:text-gray-400 hover:underline"
              onClick={handleBackToSignIn}
            >
              Back to sign in
            </button>
          </div>
        )}

        {!openChallenge && (
          <>
            <form
              className="space-y-7"
              onSubmit={(event) => void handleAuthenticateExistingMember(event)}
            >
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-3">
                Email
                <input
                  autoComplete="email"
                  required
                  type="email"
                  value={credentialMailbox}
                  onChange={(inputEventLine) => setCredentialMailbox(inputEventLine.target.value)}
                  className="mt-2 w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-transparent px-4 py-3 text-base text-gray-950 dark:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
                  placeholder="you@financial-lab.space"
                />
              </label>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-3">
                Password
                <input
                  autoComplete="current-password"
                  required
                  type="password"
                  value={credentialPasswordPlaintext}
                  onChange={(inputEventLine) =>
                    setCredentialPasswordPlaintext(inputEventLine.target.value)
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-transparent px-4 py-3 text-base text-gray-950 dark:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
                />
              </label>

              {credentialRejectionExplanation && (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {credentialRejectionExplanation}
                </p>
              )}

              <div className="pt-3">
                <button
                  disabled={formSubmissionBusy || demoShortcutBusy}
                  type="submit"
                  className="w-full py-4 rounded-2xl font-semibold text-white bg-gradient-to-r from-brand-600 to-brand-700 shadow-lg shadow-brand-700/30 ring-1 ring-white/15 hover:brightness-110 disabled:opacity-60 disabled:hover:brightness-100 transition"
                >
                  {formSubmissionBusy ? 'Signing you in…' : 'Sign in'}
                </button>
              </div>
            </form>

            {demoCredentialsConfiguredOnBuild && (
              <div className="mt-8 rounded-2xl border border-brand-500/30 dark:border-brand-400/30 bg-brand-50/60 dark:bg-brand-500/5 p-4">
                <p className="text-xs uppercase tracking-[0.25em] text-brand-700 dark:text-brand-300 font-semibold mb-2">
                  Just browsing?
                </p>
                <p className="text-sm text-gray-700 dark:text-gray-300 mb-3">
                  Skip the form. Open a fully populated demo, no signup needed.
                </p>
                <button
                  type="button"
                  onClick={() => void handleDemoShortcutFromLogin()}
                  disabled={demoShortcutBusy || formSubmissionBusy}
                  className="w-full py-3 rounded-xl font-semibold text-brand-700 dark:text-brand-200 border border-brand-500/50 dark:border-brand-400/50 hover:bg-brand-500/10 disabled:opacity-60 transition"
                >
                  {demoShortcutBusy ? 'Loading demo…' : 'Try the demo'}
                </button>
              </div>
            )}
          </>
        )}

        <p className="mt-10 text-center text-sm text-gray-500 dark:text-gray-400">
          New to FinSight?{' '}
          <Link
            className="text-brand-700 dark:text-brand-300 hover:underline font-semibold"
            to="/register"
          >
            Create an account
          </Link>
        </p>
      </section>
    </main>
  )
}
