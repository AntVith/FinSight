import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'

import { useProfile } from '../hooks/useProfile'
import {
  EMPLOYMENT_OPTIONS,
  GOAL_OPTIONS,
  INCOME_OPTIONS,
  REFERRAL_OPTIONS,
} from '../components/FinishProfileModal/profileLabels'
import type { ProfileResponse, ProfileUpdateRequest } from '../types'

const INPUT_CLASS =
  'w-full rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-gray-950 px-3 py-2.5 text-sm text-gray-900 dark:text-gray-100 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300'
const LABEL_CLASS = 'block text-sm font-medium text-gray-800 dark:text-gray-100 mb-1.5'
const ERROR_CLASS = 'mt-1 block text-sm text-red-600 dark:text-red-400'

const MAX_NAME_LENGTH = 100

/** Stored E.164 (+1XXXXXXXXXX) shown as the bare ten digits the user typed at signup. */
const phoneDigitsOf = (stored: string | null): string => (stored ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')

const labelFor = <Value extends string>(options: { value: Value; label: string }[], value: Value | null): string =>
  options.find((option) => option.value === value)?.label ?? 'Not set'

interface FieldErrors {
  first_name?: string
  last_name?: string
  phone?: string
}

const validateFields = (values: { firstName: string; lastName: string; phoneDigits: string }): FieldErrors => {
  const errors: FieldErrors = {}
  if (values.firstName.trim() === '') errors.first_name = 'Enter your first name.'
  else if (values.firstName.trim().length > MAX_NAME_LENGTH) errors.first_name = 'First name is too long.'
  if (values.lastName.trim() === '') errors.last_name = 'Enter your last name.'
  else if (values.lastName.trim().length > MAX_NAME_LENGTH) errors.last_name = 'Last name is too long.'
  if (values.phoneDigits.length > 0 && !/^[2-9]\d{9}$/.test(values.phoneDigits)) {
    errors.phone = 'Enter a valid 10-digit phone number or leave it blank.'
  }
  return errors
}

interface FormProps {
  profile: ProfileResponse
  isReadOnly: boolean
  onSave: (payload: ProfileUpdateRequest) => Promise<void>
}

const GeneralForm = ({ profile, isReadOnly, onSave }: FormProps) => {
  const [firstName, setFirstName] = useState(profile.first_name)
  const [lastName, setLastName] = useState(profile.last_name)
  const [phoneInput, setPhoneInput] = useState(phoneDigitsOf(profile.phone))
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (isReadOnly) return
    const phoneDigits = phoneInput.replace(/\D/g, '')
    const errors = validateFields({ firstName, lastName, phoneDigits })
    setFieldErrors(errors)
    setSaveMessage(null)
    if (Object.keys(errors).length > 0) return

    const payload: ProfileUpdateRequest = {}
    if (firstName.trim() !== profile.first_name) payload.first_name = firstName.trim()
    if (lastName.trim() !== profile.last_name) payload.last_name = lastName.trim()
    if (phoneDigits !== phoneDigitsOf(profile.phone)) payload.phone = phoneDigits ? `+1${phoneDigits}` : ''
    if (Object.keys(payload).length === 0) {
      setSaveMessage({ kind: 'success', text: 'No changes to save.' })
      return
    }

    setIsSaving(true)
    try {
      await onSave(payload)
      setSaveMessage({ kind: 'success', text: 'Saved.' })
    } catch {
      setSaveMessage({ kind: 'error', text: 'We could not save your changes. Try again.' })
    } finally {
      setIsSaving(false)
    }
  }

  const disabled = isReadOnly || isSaving
  // Compare as the payload does (trimmed names, bare phone digits) so whitespace-only edits are not "changes".
  const isDirty =
    firstName.trim() !== profile.first_name ||
    lastName.trim() !== profile.last_name ||
    phoneInput.replace(/\D/g, '') !== phoneDigitsOf(profile.phone)
  const editField = (setter: (value: string) => void) => (event: ChangeEvent<HTMLInputElement>) => {
    setter(event.target.value)
    setSaveMessage(null)
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate className="mt-4 max-w-md space-y-4">
      <div>
        <label htmlFor="account-email" className={LABEL_CLASS}>
          Email
        </label>
        <input id="account-email" type="email" value={profile.email} readOnly disabled className={INPUT_CLASS} />
      </div>
      <div>
        <label htmlFor="account-first-name" className={LABEL_CLASS}>
          First name
        </label>
        <input
          id="account-first-name"
          type="text"
          autoComplete="given-name"
          value={firstName}
          disabled={disabled}
          onChange={editField(setFirstName)}
          className={INPUT_CLASS}
        />
        {fieldErrors.first_name && <span role="alert" className={ERROR_CLASS}>{fieldErrors.first_name}</span>}
      </div>
      <div>
        <label htmlFor="account-last-name" className={LABEL_CLASS}>
          Last name
        </label>
        <input
          id="account-last-name"
          type="text"
          autoComplete="family-name"
          value={lastName}
          disabled={disabled}
          onChange={editField(setLastName)}
          className={INPUT_CLASS}
        />
        {fieldErrors.last_name && <span role="alert" className={ERROR_CLASS}>{fieldErrors.last_name}</span>}
      </div>
      <div>
        <label htmlFor="account-phone" className={LABEL_CLASS}>
          Phone number (optional)
        </label>
        <input
          id="account-phone"
          type="tel"
          autoComplete="tel-national"
          value={phoneInput}
          disabled={disabled}
          onChange={editField(setPhoneInput)}
          className={INPUT_CLASS}
        />
        <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
          US or Canadian numbers only. We do not verify it or send messages to it.
        </span>
        {fieldErrors.phone && <span role="alert" className={ERROR_CLASS}>{fieldErrors.phone}</span>}
      </div>
      <div>
        <span className={LABEL_CLASS}>Age bracket</span>
        <p className="text-sm text-gray-700 dark:text-gray-300">{profile.age_bracket ?? 'Not set'}</p>
      </div>
      {isReadOnly && <p className="text-sm text-gray-600 dark:text-gray-400">The demo account is read-only, so these details cannot be changed.</p>}
      {saveMessage && (
        <p
          role={saveMessage.kind === 'error' ? 'alert' : 'status'}
          className={saveMessage.kind === 'error' ? 'text-sm text-red-600 dark:text-red-400' : 'text-sm text-green-700 dark:text-green-400'}
        >
          {saveMessage.text}
        </p>
      )}
      {!isReadOnly && (
        <button
          type="submit"
          disabled={isSaving || !isDirty}
          className="min-h-11 md:min-h-9 px-5 rounded-xl bg-brand-600 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50 disabled:hover:bg-brand-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300"
        >
          {isSaving ? 'Saving…' : 'Save changes'}
        </button>
      )}
    </form>
  )
}

const ProfileAnswers = ({ profile }: { profile: ProfileResponse }) => (
  <section aria-labelledby="account-answers-heading" className="mt-8 max-w-md">
    <h3 id="account-answers-heading" className="text-base font-semibold text-gray-950 dark:text-white">
      Your profile answers
    </h3>
    <dl className="mt-3 space-y-2 text-sm">
      <div>
        <dt className="text-gray-500 dark:text-gray-400">Employment</dt>
        <dd className="text-gray-800 dark:text-gray-100">{labelFor(EMPLOYMENT_OPTIONS, profile.employment_status)}</dd>
      </div>
      <div>
        <dt className="text-gray-500 dark:text-gray-400">Income range</dt>
        <dd className="text-gray-800 dark:text-gray-100">{labelFor(INCOME_OPTIONS, profile.income_range)}</dd>
      </div>
      <div>
        <dt className="text-gray-500 dark:text-gray-400">How you heard about us</dt>
        <dd className="text-gray-800 dark:text-gray-100">{labelFor(REFERRAL_OPTIONS, profile.referral_source)}</dd>
      </div>
      <div>
        <dt className="text-gray-500 dark:text-gray-400">Goals</dt>
        <dd className="text-gray-800 dark:text-gray-100">
          {profile.financial_goals.length === 0
            ? 'Not set'
            : GOAL_OPTIONS.filter((option) => profile.financial_goals.includes(option.value))
                .map((option) => option.label)
                .join(', ')}
        </dd>
      </div>
    </dl>
    <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
      Profile answers are updated from the Finish your profile prompt.
    </p>
  </section>
)

/** Account tab for personal details; reads and writes only through useProfile. */
export const AccountGeneral = () => {
  const { profile, status, isReadOnly, reload, save } = useProfile()

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-950 dark:text-white">General</h2>
      {status === 'loading' && <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">Loading your profile…</p>}
      {status === 'error' && (
        <div role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          <p>We could not load your profile.</p>
          <button
            type="button"
            onClick={reload}
            className="mt-2 min-h-11 md:min-h-9 px-4 rounded-xl border border-gray-300 dark:border-white/15 text-gray-800 dark:text-gray-100"
          >
            Retry
          </button>
        </div>
      )}
      {status === 'ready' && profile && (
        <>
          <GeneralForm profile={profile} isReadOnly={isReadOnly} onSave={(payload) => save(payload)} />
          {profile.age_consent_personalization && <ProfileAnswers profile={profile} />}
        </>
      )}
    </div>
  )
}
