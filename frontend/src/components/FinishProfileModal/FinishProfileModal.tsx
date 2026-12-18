import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'

import { getProfile, updateProfile } from '../../api/client'
import { useAuthenticatedSession } from '../../context/AuthContext'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { useScrollLock } from '../../hooks/useScrollLock'
import type {
  EmploymentStatus,
  FinancialGoal,
  IncomeRange,
  ProfileResponse,
  ProfileUpdateRequest,
  ReferralSource,
} from '../../types'
import {
  EMPLOYMENT_OPTIONS,
  GOAL_OPTIONS,
  INCOME_OPTIONS,
  MAX_FINANCIAL_GOALS,
  REFERRAL_OPTIONS,
} from './profileLabels'
import type { LabeledOption } from './profileLabels'

const SELECT_CLASS =
  'w-full rounded-xl border border-gray-300 dark:border-white/15 bg-white dark:bg-gray-950 px-3 py-2.5 text-sm text-gray-900 dark:text-gray-100 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 dark:focus-visible:ring-brand-300'

const LABEL_CLASS = 'block text-sm font-medium text-gray-800 dark:text-gray-100 mb-1.5'

interface SelectFieldProps<Value extends string> {
  label: string
  helper?: string
  value: Value | ''
  options: LabeledOption<Value>[]
  disabled: boolean
  onChange: (next: Value | '') => void
}

const SelectField = <Value extends string>({
  label,
  helper,
  value,
  options,
  disabled,
  onChange,
}: SelectFieldProps<Value>) => {
  const fieldId = useId()
  const helperId = `${fieldId}-helper`
  return (
    <div>
      <label htmlFor={fieldId} className={LABEL_CLASS}>
        {label}
      </label>
      <select
        id={fieldId}
        value={value}
        disabled={disabled}
        aria-describedby={helper ? helperId : undefined}
        onChange={(event) => onChange(event.target.value as Value | '')}
        className={SELECT_CLASS}
      >
        <option value="">Choose one</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {helper && (
        <p id={helperId} className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
          {helper}
        </p>
      )}
    </div>
  )
}

const sameGoals = (left: FinancialGoal[], right: FinancialGoal[]): boolean =>
  left.length === right.length && left.every((goal) => right.includes(goal))

const responseStatus = (error: unknown): number | null => {
  if (typeof error !== 'object' || error === null || !('response' in error)) return null
  const status = (error as { response?: { status?: unknown } }).response?.status
  return typeof status === 'number' ? status : null
}

// Page-session memory (not storage) of who already saw the modal, so a Dashboard remount
// before the skip request lands cannot reopen it and burn the re-offer early.
let openedForUserId: number | null = null

/** FinishProfileModal asks signed-in users for the optional profile answers; it never blocks the app. */
export const FinishProfileModal = () => {
  const { isDemoSession, authenticatedUser } = useAuthenticatedSession()
  const userId = authenticatedUser?.id ?? null
  const [profile, setProfile] = useState<ProfileResponse | null>(null)
  const [open, setOpen] = useState(false)
  const [employment, setEmployment] = useState<EmploymentStatus | ''>('')
  const [income, setIncome] = useState<IncomeRange | ''>('')
  const [referral, setReferral] = useState<ReferralSource | ''>('')
  const [goals, setGoals] = useState<FinancialGoal[]>([])
  const [consentChecked, setConsentChecked] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const fetchedRef = useRef(false)

  useEffect(() => {
    if (isDemoSession || userId === null) return undefined
    if (openedForUserId !== null && openedForUserId !== userId) openedForUserId = null
    if (openedForUserId === userId) return undefined
    if (fetchedRef.current) return undefined
    fetchedRef.current = true
    let cancelled = false
    const load = async () => {
      try {
        const loaded = await getProfile()
        if (cancelled || !loaded.show_profile_prompt) return
        openedForUserId = userId
        returnFocusRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null
        setProfile(loaded)
        setEmployment(loaded.employment_status ?? '')
        setIncome(loaded.income_range ?? '')
        setReferral(loaded.referral_source ?? '')
        setGoals(loaded.financial_goals)
        setOpen(true)
      } catch {
        // The prompt is optional; a failed lookup leaves the app untouched.
      }
    }
    void load()
    return () => {
      cancelled = true
      // Strict-mode remounts rerun the effect, so allow a fresh fetch after cleanup.
      fetchedRef.current = false
    }
  }, [isDemoSession, userId])

  useFocusTrap(dialogRef, open)
  useScrollLock(open)

  useEffect(() => {
    if (open) dialogRef.current?.focus()
  }, [open])

  const close = useCallback(() => {
    setOpen(false)
    returnFocusRef.current?.focus()
  }, [])

  const skip = useCallback(() => {
    close()
    // Skipping is best effort: a failed request must never trap the user.
    void updateProfile({ skipped: true }).catch(() => undefined)
  }, [close])

  useEffect(() => {
    if (!open) return undefined
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || saving) return
      skip()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, saving, skip])

  if (!open || !profile) return null

  const needsConsent = !profile.age_consent_personalization
  const fieldsDisabled = saving || (needsConsent && !consentChecked)
  const goalsAtLimit = goals.length >= MAX_FINANCIAL_GOALS

  const buildPayload = (): ProfileUpdateRequest => {
    const payload: ProfileUpdateRequest = {}
    if (employment && employment !== profile.employment_status) payload.employment_status = employment
    if (income && income !== profile.income_range) payload.income_range = income
    if (referral && referral !== profile.referral_source) payload.referral_source = referral
    if (goals.length > 0 && !sameGoals(goals, profile.financial_goals)) {
      payload.financial_goals = GOAL_OPTIONS.filter((option) => goals.includes(option.value)).map(
        (option) => option.value
      )
    }
    if (needsConsent && consentChecked) payload.age_consent_personalization = true
    return payload
  }

  const payload = buildPayload()
  const hasAnswers = Object.keys(payload).some((key) => key !== 'age_consent_personalization')

  const toggleGoal = (goal: FinancialGoal) => {
    setGoals((current) =>
      current.includes(goal)
        ? current.filter((existing) => existing !== goal)
        : current.length >= MAX_FINANCIAL_GOALS
          ? current
          : [...current, goal]
    )
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving || !hasAnswers) return
    setSaving(true)
    setErrorMessage(null)
    try {
      await updateProfile(payload)
      setSaving(false)
      close()
    } catch (error) {
      setSaving(false)
      setErrorMessage(
        responseStatus(error) === 400
          ? 'Check your answers and try again.'
          : 'We could not save your answers. Try again, or skip for now.'
      )
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div aria-hidden className="absolute inset-0 bg-black/45" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-gray-900 p-6 shadow-xl shadow-black/20 focus:outline-none"
      >
        <h2 id={titleId} className="text-xl font-semibold tracking-tight text-gray-950 dark:text-white">
          Finish your profile
        </h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Every question is optional. You can skip this and come back later.
        </p>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-5">
          {needsConsent && (
            <label className="flex items-start gap-3 text-sm text-gray-800 dark:text-gray-100">
              <input
                type="checkbox"
                checked={consentChecked}
                disabled={saving}
                onChange={(event) => setConsentChecked(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-gray-300"
              />
              <span>Use my age and these answers to personalize my insights</span>
            </label>
          )}

          <SelectField
            label="Employment status"
            value={employment}
            options={EMPLOYMENT_OPTIONS}
            disabled={fieldsDisabled}
            onChange={setEmployment}
          />
          <SelectField
            label="Income range"
            helper="Ranges only. We never ask for an exact figure."
            value={income}
            options={INCOME_OPTIONS}
            disabled={fieldsDisabled}
            onChange={setIncome}
          />

          <fieldset disabled={fieldsDisabled}>
            <legend className={LABEL_CLASS}>Financial goals</legend>
            <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
              Choose up to {MAX_FINANCIAL_GOALS}.
            </p>
            <div className="flex flex-wrap gap-2">
              {GOAL_OPTIONS.map((option) => {
                const selected = goals.includes(option.value)
                return (
                  <label
                    key={option.value}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                      selected
                        ? 'border-brand-600 bg-brand-50 text-brand-900 dark:bg-brand-900/40 dark:text-brand-100'
                        : 'border-gray-300 dark:border-white/15 text-gray-800 dark:text-gray-100'
                    } ${fieldsDisabled || (goalsAtLimit && !selected) ? 'opacity-50' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={fieldsDisabled || (goalsAtLimit && !selected)}
                      onChange={() => toggleGoal(option.value)}
                      className="h-4 w-4"
                    />
                    {option.label}
                  </label>
                )
              })}
            </div>
          </fieldset>

          <SelectField
            label="How you heard about us"
            value={referral}
            options={REFERRAL_OPTIONS}
            disabled={fieldsDisabled}
            onChange={setReferral}
          />

          {errorMessage && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {errorMessage}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={skip}
              disabled={saving}
              className="rounded-full px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 disabled:opacity-50"
            >
              Skip
            </button>
            <button
              type="submit"
              disabled={saving || fieldsDisabled || !hasAnswers}
              className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  )
}
