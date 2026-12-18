import axios from 'axios'
import { type FormEvent, useEffect, useState } from 'react'

import { getProfile, startAddPhone, verifyAddPhone } from '../../api/client'
import { useAuthenticatedSession } from '../../context/AuthContext'
import { PhoneCodeStep } from '../PhoneCodeStep/PhoneCodeStep'
import { WRONG_CODE_MESSAGE } from '../PhoneCodeStep/phoneCodeCopy'

type Stage = 'hidden' | 'prompt' | 'number' | 'code'

interface PendingVerification {
  fullPhone: string
  maskedPhone: string
  resendSeconds: number
}

const statusOf = (failure: unknown): number | undefined =>
  axios.isAxiosError(failure) ? failure.response?.status : undefined

const inputClass =
  'mt-1 block w-full rounded-xl border border-gray-200 dark:border-gray-800 bg-transparent px-3 py-2 text-sm text-gray-950 dark:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600'

/** AddPhonePrompt asks legacy accounts without a verified phone to add one, once per load. */
export const AddPhonePrompt = () => {
  const { isDemoSession } = useAuthenticatedSession()
  const [stage, setStage] = useState<Stage>('hidden')
  const [countryCode, setCountryCode] = useState<'US' | 'CA'>('US')
  const [phoneInput, setPhoneInput] = useState('')
  const [pending, setPending] = useState<PendingVerification | null>(null)
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (isDemoSession) return
    let cancelled = false
    const loadProfile = async () => {
      try {
        const profile = await getProfile()
        if (!cancelled && !profile.phone_verified) setStage('prompt')
      } catch {
        // Without a profile there is nothing to ask; stay hidden.
      }
    }
    void loadProfile()
    return () => {
      cancelled = true
    }
  }, [isDemoSession])

  if (isDemoSession || stage === 'hidden') return null

  const phoneDigits = phoneInput.replace(/\D/g, '')
  const fullPhone = `+1${phoneDigits}`

  const sendCode = async (): Promise<number> => {
    const started = await startAddPhone({ phone: fullPhone })
    setPending({
      fullPhone,
      maskedPhone: started.masked_phone,
      resendSeconds: started.resend_available_in_seconds,
    })
    return started.resend_available_in_seconds
  }

  const failureCopy = (failure: unknown, fallback: string): string => {
    switch (statusOf(failure)) {
      case 400:
        return fallback
      case 429:
        return 'Too many attempts. Please try again later.'
      default:
        return 'Something went wrong. Please try again.'
    }
  }

  const handleNumberSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!/^[2-9]\d{9}$/.test(phoneDigits)) {
      setErrorMessage('Enter a valid 10-digit phone number.')
      return
    }
    setBusy(true)
    setErrorMessage(null)
    try {
      await sendCode()
      setStage('code')
    } catch (failure) {
      if (statusOf(failure) === 409) {
        setStage('hidden')
        return
      }
      setErrorMessage(failureCopy(failure, 'That phone number was not accepted. Check it and try again.'))
    } finally {
      setBusy(false)
    }
  }

  const handleCodeSubmit = async (code: string) => {
    if (!pending) return
    setBusy(true)
    setErrorMessage(null)
    try {
      await verifyAddPhone({ phone: pending.fullPhone, code })
      setStage('hidden')
    } catch (failure) {
      if (statusOf(failure) === 409) {
        setStage('hidden')
        return
      }
      setErrorMessage(failureCopy(failure, WRONG_CODE_MESSAGE))
    } finally {
      setBusy(false)
    }
  }

  const handleResend = async (): Promise<number> => {
    setErrorMessage(null)
    try {
      return await sendCode()
    } catch (failure) {
      setErrorMessage(failureCopy(failure, 'That phone number was not accepted. Check it and try again.'))
      throw failure
    }
  }

  return (
    <section
      aria-label="Add a phone number"
      className="mb-6 rounded-2xl border border-brand-200 dark:border-brand-800 bg-brand-50/60 dark:bg-brand-950/30 p-4"
    >
      {stage === 'prompt' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
            Secure your account: add a phone number for two-step sign-in
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStage('number')}
              className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
            >
              Add phone
            </button>
            <button
              type="button"
              onClick={() => setStage('hidden')}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-200 hover:underline"
            >
              Not now
            </button>
          </div>
        </div>
      )}

      {stage === 'number' && (
        <form className="space-y-3" onSubmit={(event) => void handleNumberSubmit(event)}>
          <div className="flex gap-3">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
              Country
              <select
                value={countryCode}
                className={inputClass}
                onChange={(event) => setCountryCode(event.target.value as 'US' | 'CA')}
              >
                <option value="US">US +1</option>
                <option value="CA">CA +1</option>
              </select>
            </label>
            <label className="block flex-1 text-sm font-medium text-gray-700 dark:text-gray-200">
              Phone number
              <input
                type="tel"
                value={phoneInput}
                autoComplete="tel-national"
                inputMode="tel"
                className={inputClass}
                onChange={(event) => setPhoneInput(event.target.value)}
              />
            </label>
          </div>
          {errorMessage && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {errorMessage}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
            >
              {busy ? 'Sending…' : 'Send code'}
            </button>
            <button
              type="button"
              onClick={() => setStage('hidden')}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-200 hover:underline"
            >
              Not now
            </button>
          </div>
        </form>
      )}

      {stage === 'code' && pending && (
        <PhoneCodeStep
          maskedPhone={pending.maskedPhone}
          resendCooldownSeconds={pending.resendSeconds}
          loading={busy}
          errorMessage={errorMessage}
          onSubmit={handleCodeSubmit}
          onResend={handleResend}
        />
      )}
    </section>
  )
}
