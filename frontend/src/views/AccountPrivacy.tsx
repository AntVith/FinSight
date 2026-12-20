import { useState } from 'react'

import { Link } from 'react-router-dom'

import { LEGAL_VERSION } from '../content/legal'
import { useProfile } from '../hooks/useProfile'
import type { ProfileResponse, ProfileUpdateRequest } from '../types'

interface ToggleProps {
  id: string
  label: string
  description: string
  checked: boolean
  disabled: boolean
  onChange: (next: boolean) => void
}

const Toggle = ({ id, label, description, checked, disabled, onChange }: ToggleProps) => (
  <div className="flex items-start justify-between gap-4 py-4">
    <div>
      <label htmlFor={id} className="text-sm font-medium text-gray-900 dark:text-gray-100">
        {label}
      </label>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>
    </div>
    <input
      id={id}
      type="checkbox"
      role="switch"
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
      className="mt-1 h-5 w-5 shrink-0 accent-brand-600 disabled:opacity-50"
    />
  </div>
)

const BUTTON_CLASS =
  'min-h-11 md:min-h-9 px-4 rounded-xl text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300'

/** Account tab with the two consent toggles; each change sends only its own flag. */
export const AccountPrivacy = () => {
  const { profile, status, isReadOnly, reload, save } = useProfile()
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isConfirmingPersonalizationOff, setIsConfirmingPersonalizationOff] = useState(false)

  const applyChange = async (payload: ProfileUpdateRequest, optimisticPatch: Partial<ProfileResponse>) => {
    setErrorMessage(null)
    setIsSaving(true)
    try {
      await save(payload, optimisticPatch)
    } catch {
      setErrorMessage('We could not save that change. It has been reverted.')
    } finally {
      setIsSaving(false)
    }
  }

  const handlePersonalizationChange = (next: boolean) => {
    if (next) {
      void applyChange({ age_consent_personalization: true }, { age_consent_personalization: true })
      return
    }
    setIsConfirmingPersonalizationOff(true)
  }

  const confirmPersonalizationOff = () => {
    setIsConfirmingPersonalizationOff(false)
    void applyChange(
      { age_consent_personalization: false },
      {
        age_consent_personalization: false,
        employment_status: null,
        income_range: null,
        referral_source: null,
        financial_goals: [],
      }
    )
  }

  const disabled = isReadOnly || isSaving

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-950 dark:text-white">Privacy and consents</h2>
      {status === 'loading' && <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">Loading your privacy settings…</p>}
      {status === 'error' && (
        <div role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          <p>We could not load your privacy settings.</p>
          <button
            type="button"
            onClick={reload}
            className={`${BUTTON_CLASS} mt-2 border border-gray-300 dark:border-white/15 text-gray-800 dark:text-gray-100`}
          >
            Retry
          </button>
        </div>
      )}
      {status === 'ready' && profile && (
        <div className="mt-2 max-w-xl divide-y divide-gray-200 dark:divide-white/10">
          <Toggle
            id="privacy-personalization"
            label="Personalized insights"
            description="Use your age and profile answers to tailor insights."
            checked={profile.age_consent_personalization}
            disabled={disabled}
            onChange={handlePersonalizationChange}
          />
          <Toggle
            id="privacy-marketing"
            label="Product emails"
            description="Allow product news and tips by email. Nothing is sent today."
            checked={profile.marketing_consent}
            disabled={disabled}
            onChange={(next) => void applyChange({ marketing_consent: next }, { marketing_consent: next })}
          />
          {isReadOnly && <p className="pt-4 text-sm text-gray-600 dark:text-gray-400">The demo account is read-only.</p>}
          {errorMessage && (
            <p role="alert" className="pt-4 text-sm text-red-600 dark:text-red-400">
              {errorMessage}
            </p>
          )}
        </div>
      )}
      <section aria-labelledby="privacy-terms-heading" className="mt-8 max-w-xl text-sm text-gray-600 dark:text-gray-300">
        <h3 id="privacy-terms-heading" className="text-base font-semibold text-gray-950 dark:text-white">
          Terms and privacy
        </h3>
        <p className="mt-2">Terms version accepted: {LEGAL_VERSION}. The acceptance date is not shown here.</p>
        <p className="mt-2">
          <Link to="/terms" className="underline">
            Terms of service
          </Link>
          {' · '}
          <Link to="/privacy" className="underline">
            Privacy policy
          </Link>
        </p>
      </section>
      {isConfirmingPersonalizationOff && (
        <div role="alertdialog" aria-labelledby="privacy-confirm-title" className="mt-4 max-w-xl rounded-xl border border-amber-300 dark:border-amber-500/40 p-4">
          <p id="privacy-confirm-title" className="text-sm text-gray-900 dark:text-gray-100">
            Turning this off deletes your saved profile answers.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={confirmPersonalizationOff} className={`${BUTTON_CLASS} bg-brand-600 text-white hover:bg-brand-700`}>
              Turn off and delete answers
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmingPersonalizationOff(false)}
              className={`${BUTTON_CLASS} border border-gray-300 dark:border-white/15 text-gray-800 dark:text-gray-100`}
            >
              Keep on
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
