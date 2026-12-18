import { type FormEvent, useEffect, useState } from 'react'

const DEFAULT_RESEND_COOLDOWN_SECONDS = 30

interface Props {
  /** Server-masked phone, for example "(•••) •••-0142". Never pass the full number. */
  maskedPhone: string
  /** Seconds before a resend is allowed, seeded from resend_available_in_seconds. */
  resendCooldownSeconds: number
  /** True while the submitted code is being verified. */
  loading: boolean
  /** Plain-language failure from the last verify or resend attempt. */
  errorMessage: string | null
  onSubmit: (code: string) => Promise<void>
  /** Resolves to the next cooldown in seconds, or nothing to use the default. */
  onResend: () => Promise<number | void>
}

/** PhoneCodeStep collects a 6-digit SMS code and manages the resend countdown. */
export const PhoneCodeStep = ({
  maskedPhone,
  resendCooldownSeconds,
  loading,
  errorMessage,
  onSubmit,
  onResend,
}: Props) => {
  const [codeDigits, setCodeDigits] = useState('')
  const [secondsUntilResend, setSecondsUntilResend] = useState(resendCooldownSeconds)
  const [resendBusy, setResendBusy] = useState(false)

  const countdownActive = secondsUntilResend > 0

  useEffect(() => {
    if (!countdownActive) return
    const countdownTimer = window.setInterval(() => {
      setSecondsUntilResend((remaining) => Math.max(0, remaining - 1))
    }, 1000)
    return () => window.clearInterval(countdownTimer)
  }, [countdownActive])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (codeDigits.length !== 6) return
    await onSubmit(codeDigits)
  }

  const handleResend = async () => {
    setResendBusy(true)
    try {
      const nextCooldown = await onResend()
      setCodeDigits('')
      setSecondsUntilResend(nextCooldown ?? DEFAULT_RESEND_COOLDOWN_SECONDS)
    } catch {
      // The parent surfaces the failure through errorMessage.
    } finally {
      setResendBusy(false)
    }
  }

  const resendDisabled = secondsUntilResend > 0 || resendBusy || loading

  return (
    <form className="space-y-6" onSubmit={(event) => void handleSubmit(event)}>
      <p className="text-sm text-gray-600 dark:text-gray-300">
        We sent a 6-digit code to <span className="font-semibold">{maskedPhone}</span>. Enter it
        below to confirm it is you.
      </p>

      <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
        Verification code
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="[0-9]{6}"
          value={codeDigits}
          className="mt-2 block w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-transparent px-4 py-3 text-center text-2xl tracking-[0.5em] text-gray-950 dark:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
          onChange={(event) => setCodeDigits(event.target.value.replace(/\D/g, '').slice(0, 6))}
        />
      </label>

      {errorMessage && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || codeDigits.length !== 6}
        className="w-full py-4 rounded-2xl font-semibold text-white bg-gradient-to-r from-brand-600 to-brand-700 shadow-lg shadow-brand-700/30 ring-1 ring-white/15 hover:brightness-110 disabled:opacity-60 disabled:hover:brightness-100 transition"
      >
        {loading ? 'Verifying…' : 'Verify'}
      </button>

      <div className="text-center text-sm text-gray-500 dark:text-gray-400">
        <button
          type="button"
          disabled={resendDisabled}
          onClick={() => void handleResend()}
          className="font-semibold text-brand-700 dark:text-brand-300 hover:underline disabled:opacity-60 disabled:no-underline"
        >
          Resend code
        </button>
        {secondsUntilResend > 0 && (
          <span className="ml-2">{`Resend available in ${secondsUntilResend}s`}</span>
        )}
      </div>
    </form>
  )
}
