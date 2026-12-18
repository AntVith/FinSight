import axios from 'axios'
import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { PhoneCodeStep } from '../components/PhoneCodeStep/PhoneCodeStep'
import { WRONG_CODE_MESSAGE } from '../components/PhoneCodeStep/phoneCodeCopy'
import { useAuthenticatedSession } from '../context/AuthContext'
import type { ChallengeResponse } from '../types'

type SignupStep = 1 | 2 | 3

type FieldErrors = Partial<Record<string, string>>

const MINIMUM_PASSWORD_LENGTH = 10
const MINIMUM_AGE_YEARS = 18
const TOTAL_STEPS = 3
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const inputClass =
  'mt-2 block w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-transparent px-4 py-3 text-gray-950 dark:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600'
const labelClass = 'text-sm font-medium text-gray-700 dark:text-gray-200'
const reasonClass = 'text-xs block mt-2 text-gray-500 dark:text-gray-400'
const errorClass = 'text-xs block mt-2 text-red-600 dark:text-red-400'
const primaryButtonClass =
  'w-full py-4 rounded-2xl font-semibold text-white bg-gradient-to-r from-brand-600 to-brand-700 shadow-lg shadow-brand-700/30 ring-1 ring-white/15 hover:brightness-110 disabled:opacity-60 disabled:hover:brightness-100 transition'

const strengthHint = (password: string): string => {
  if (password.length === 0) return ''
  if (password.length < MINIMUM_PASSWORD_LENGTH) return 'Too short'
  const varietyCount = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) =>
    pattern.test(password)
  ).length
  if (password.length >= 14 || varietyCount >= 3) return 'Strong'
  return 'Fair: add numbers, capitals, or symbols'
}

const yearsSince = (isoDate: string, today: Date): number | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const birthDate = new Date(year, month - 1, day)
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return null
  }
  let years = today.getFullYear() - year
  const birthdayPassed =
    today.getMonth() > month - 1 || (today.getMonth() === month - 1 && today.getDate() >= day)
  if (!birthdayPassed) years -= 1
  return years
}

const validateAccount = (values: {
  firstName: string
  lastName: string
  email: string
  password: string
  termsAccepted: boolean
}): FieldErrors => {
  const errors: FieldErrors = {}
  if (!values.firstName.trim()) errors.firstName = 'Enter your first name.'
  if (!values.lastName.trim()) errors.lastName = 'Enter your last name.'
  if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = 'Enter a valid email address.'
  if (values.password.length < MINIMUM_PASSWORD_LENGTH) {
    errors.password = 'Password must be at least 10 characters.'
  }
  if (!values.termsAccepted) {
    errors.terms = 'Accept the terms and privacy policy to continue.'
  }
  return errors
}

const validateAboutYou = (values: { dateOfBirth: string; phoneDigits: string }): FieldErrors => {
  const errors: FieldErrors = {}
  const years = yearsSince(values.dateOfBirth, new Date())
  if (years === null || years < 0) {
    errors.dateOfBirth = 'Enter a valid date of birth.'
  } else if (years < MINIMUM_AGE_YEARS) {
    errors.dateOfBirth = 'You must be 18 or older to create an account'
  }
  if (!/^[2-9]\d{9}$/.test(values.phoneDigits)) {
    errors.phone = 'Enter a valid 10-digit phone number.'
  }
  return errors
}

const statusOf = (failure: unknown): number | undefined =>
  axios.isAxiosError(failure) ? failure.response?.status : undefined

const registerFailureCopy = (failure: unknown): string => {
  switch (statusOf(failure)) {
    case 409:
      return 'An account with that email already exists. Go back to use a different email.'
    case 400:
      return 'Some details were not accepted. Go back and check them.'
    case 429:
      return 'Too many attempts. Try again later.'
    default:
      return 'We could not create your account. Try again shortly.'
  }
}

const verifyFailureCopy = (failure: unknown): string => {
  switch (statusOf(failure)) {
    case 400:
    case 401:
      return WRONG_CODE_MESSAGE
    case 429:
      return 'Too many attempts. Try again later.'
    default:
      return 'We could not verify the code. Try again shortly.'
  }
}

const resendFailureCopy = (failure: unknown): string =>
  statusOf(failure) === 429
    ? 'Too many codes requested. Try again later.'
    : 'We could not send a new code. Try again shortly.'

/** Register runs the three-step signup: account, about you, then phone code. */
export const Register = () => {
  const navigate = useNavigate()
  const {
    signUpWithCredentials,
    verifySignupCode,
    resendCode,
    clearPendingChallenge,
    enterDemoSandboxSession,
    demoCredentialsConfiguredOnBuild,
  } = useAuthenticatedSession()

  const [currentStep, setCurrentStep] = useState<SignupStep>(1)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [countryCode, setCountryCode] = useState<'US' | 'CA'>('US')
  const [phoneInput, setPhoneInput] = useState('')
  const [personalizationConsent, setPersonalizationConsent] = useState(false)
  const [marketingConsent, setMarketingConsent] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [demoShortcutBusy, setDemoShortcutBusy] = useState(false)
  const [challenge, setChallenge] = useState<ChallengeResponse | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)

  const phoneDigits = phoneInput.replace(/\D/g, '')

  const handleContinue = (event: FormEvent) => {
    event.preventDefault()
    const errors = validateAccount({ firstName, lastName, email, password, termsAccepted })
    setFieldErrors(errors)
    if (Object.keys(errors).length === 0) {
      setFormError(null)
      setCurrentStep(2)
    }
  }

  const handleCreateAccount = async (event: FormEvent) => {
    event.preventDefault()
    const errors = validateAboutYou({ dateOfBirth, phoneDigits })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setFormError(null)
    setSubmitting(true)
    try {
      const signupChallenge = await signUpWithCredentials({
        email: email.trim(),
        password,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: `+1${phoneDigits}`,
        date_of_birth: dateOfBirth,
        terms_accepted: termsAccepted,
        age_consent_personalization: personalizationConsent,
        marketing_consent: marketingConsent,
      })
      setChallenge(signupChallenge)
      setCodeError(null)
      setCurrentStep(3)
    } catch (failure) {
      setFormError(registerFailureCopy(failure))
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyCode = async (code: string) => {
    setCodeError(null)
    setVerifying(true)
    try {
      await verifySignupCode(code)
      navigate('/dashboard', { replace: true })
    } catch (failure) {
      setCodeError(verifyFailureCopy(failure))
    } finally {
      setVerifying(false)
    }
  }

  const handleResendCode = async (): Promise<number> => {
    setCodeError(null)
    try {
      const refreshed = await resendCode()
      setChallenge(refreshed)
      return refreshed.resend_available_in_seconds
    } catch (failure) {
      setCodeError(resendFailureCopy(failure))
      throw failure
    }
  }

  const handleStartOver = () => {
    clearPendingChallenge()
    setChallenge(null)
    setCodeError(null)
    setCurrentStep(1)
  }

  const handleDemoShortcut = async () => {
    setFormError(null)
    try {
      setDemoShortcutBusy(true)
      await enterDemoSandboxSession()
      navigate('/dashboard', { replace: true })
    } catch {
      setFormError('Demo login is not available right now. Try again shortly.')
    } finally {
      setDemoShortcutBusy(false)
    }
  }

  const stepTitle: Record<SignupStep, string> = {
    1: 'Your account',
    2: 'About you',
    3: 'Confirm your phone',
  }

  return (
    <main className="min-h-[calc(100vh-73px)] flex items-center justify-center px-4 py-14 bg-gray-50 dark:bg-gray-950">
      <section className="w-full max-w-xl bg-white dark:bg-black/40 backdrop-blur-xl rounded-[1.9rem] border border-gray-100 dark:border-gray-900 shadow-[0_40px_60px_-20px_rgb(11_114_133_/_0.45)] px-12 py-12">
        <header className="mb-10 text-center">
          <p className="uppercase tracking-[0.35em] text-xs text-brand-700 dark:text-brand-300 mb-4">
            Create account
          </p>
          <h1 className="text-[2.65rem] font-semibold tracking-tighter text-gray-950 dark:text-white">
            Join FinSight
          </h1>
          <h2 className="mt-4 text-lg font-medium text-gray-700 dark:text-gray-200">
            {stepTitle[currentStep]}
          </h2>
          <p className="mt-6 text-sm text-gray-500 dark:text-gray-400">
            {`Step ${currentStep} of ${TOTAL_STEPS}`}
          </p>
          <div
            role="progressbar"
            aria-label="Signup progress"
            aria-valuemin={1}
            aria-valuemax={TOTAL_STEPS}
            aria-valuenow={currentStep}
            className="mt-3 h-2 w-full rounded-full bg-gray-100 dark:bg-gray-900 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-brand-600 transition-all"
              style={{ width: `${(currentStep / TOTAL_STEPS) * 100}%` }}
            />
          </div>
        </header>

        {currentStep === 1 && (
          <form className="space-y-6" noValidate onSubmit={handleContinue}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className={labelClass}>
                First name
                <input
                  value={firstName}
                  autoComplete="given-name"
                  className={inputClass}
                  onChange={(event) => setFirstName(event.target.value)}
                />
                {fieldErrors.firstName && <span className={errorClass}>{fieldErrors.firstName}</span>}
              </label>
              <label className={labelClass}>
                Last name
                <input
                  value={lastName}
                  autoComplete="family-name"
                  className={inputClass}
                  onChange={(event) => setLastName(event.target.value)}
                />
                {fieldErrors.lastName && <span className={errorClass}>{fieldErrors.lastName}</span>}
              </label>
            </div>

            <label className={`${labelClass} block`}>
              Email
              <input
                type="email"
                value={email}
                autoComplete="email"
                className={inputClass}
                onChange={(event) => setEmail(event.target.value)}
              />
              <span className={reasonClass}>We use it to sign you in and send account notices.</span>
              {fieldErrors.email && <span className={errorClass}>{fieldErrors.email}</span>}
            </label>

            <div>
              <label className={`${labelClass} block`} htmlFor="signup-password">
                Password
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={passwordVisible ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  className={`${inputClass} pr-20`}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  aria-pressed={passwordVisible}
                  className="absolute right-4 top-1/2 mt-1 -translate-y-1/2 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:underline"
                  onClick={() => setPasswordVisible((visible) => !visible)}
                >
                  {passwordVisible ? 'Hide' : 'Show'}
                </button>
              </div>
              <span className={reasonClass}>
                Use at least 10 characters. Pasting from a password manager is fine.
                {password && ` Strength: ${strengthHint(password)}`}
              </span>
              {fieldErrors.password && <span className={errorClass}>{fieldErrors.password}</span>}
            </div>

            <div>
              <label className="flex items-start gap-3 text-sm text-gray-700 dark:text-gray-200">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  className="mt-1"
                  onChange={(event) => setTermsAccepted(event.target.checked)}
                />
                <span>
                  I agree to the <span className="font-semibold">Terms of Service</span> and{' '}
                  <span className="font-semibold">Privacy Policy</span>
                </span>
              </label>
              {fieldErrors.terms && <span className={errorClass}>{fieldErrors.terms}</span>}
            </div>

            <button type="submit" className={primaryButtonClass}>
              Continue
            </button>
          </form>
        )}

        {currentStep === 2 && (
          <form
            className="space-y-6"
            noValidate
            onSubmit={(event) => void handleCreateAccount(event)}
          >
            <label className={`${labelClass} block`}>
              Date of birth
              <input
                type="date"
                value={dateOfBirth}
                autoComplete="bday"
                className={inputClass}
                onChange={(event) => setDateOfBirth(event.target.value)}
              />
              <span className={reasonClass}>
                We confirm you are 18 or older and tailor insights to your life stage.
              </span>
              {fieldErrors.dateOfBirth && <span className={errorClass}>{fieldErrors.dateOfBirth}</span>}
            </label>

            <div>
              <div className="flex gap-3">
                <label className={labelClass}>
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
                <label className={`${labelClass} flex-1`}>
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
              <span className={reasonClass}>
                We text a code to confirm it is you and to secure your account.
              </span>
              {fieldErrors.phone && <span className={errorClass}>{fieldErrors.phone}</span>}
            </div>

            <label className="flex items-start gap-3 text-sm text-gray-700 dark:text-gray-200">
              <input
                type="checkbox"
                checked={personalizationConsent}
                className="mt-1"
                onChange={(event) => setPersonalizationConsent(event.target.checked)}
              />
              <span>Use my age and optional answers to personalize insights</span>
            </label>

            <label className="flex items-start gap-3 text-sm text-gray-700 dark:text-gray-200">
              <input
                type="checkbox"
                checked={marketingConsent}
                className="mt-1"
                onChange={(event) => setMarketingConsent(event.target.checked)}
              />
              <span>Send me product news and offers</span>
            </label>

            {formError && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {formError}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                disabled={submitting}
                className="px-6 py-4 rounded-2xl font-semibold text-brand-700 dark:text-brand-200 border border-brand-500/50 dark:border-brand-400/50 hover:bg-brand-500/10 disabled:opacity-60 transition"
                onClick={() => {
                  setFieldErrors({})
                  setFormError(null)
                  setCurrentStep(1)
                }}
              >
                Back
              </button>
              <button type="submit" disabled={submitting} className={primaryButtonClass}>
                {submitting ? 'Creating your account…' : 'Create account'}
              </button>
            </div>
          </form>
        )}

        {currentStep === 3 && challenge && (
          <div className="space-y-6">
            <PhoneCodeStep
              maskedPhone={challenge.masked_phone}
              resendCooldownSeconds={challenge.resend_available_in_seconds}
              loading={verifying}
              errorMessage={codeError}
              onSubmit={handleVerifyCode}
              onResend={handleResendCode}
            />
            <button
              type="button"
              className="w-full text-sm text-gray-500 dark:text-gray-400 hover:underline"
              onClick={handleStartOver}
            >
              Use a different phone number or email
            </button>
          </div>
        )}

        {currentStep === 1 && formError && (
          <p role="alert" className="mt-6 text-sm text-red-600 dark:text-red-400">
            {formError}
          </p>
        )}

        {currentStep === 1 && demoCredentialsConfiguredOnBuild && (
          <div className="mt-8 rounded-2xl border border-brand-500/30 dark:border-brand-400/30 bg-brand-50/60 dark:bg-brand-500/5 p-4">
            <p className="text-xs uppercase tracking-[0.25em] text-brand-700 dark:text-brand-300 font-semibold mb-2">
              Not ready to commit?
            </p>
            <p className="text-sm text-gray-700 dark:text-gray-300 mb-3">
              Skip signup. Browse a fully populated demo with seeded transactions and live insights.
            </p>
            <button
              type="button"
              onClick={() => void handleDemoShortcut()}
              disabled={demoShortcutBusy}
              className="w-full py-3 rounded-xl font-semibold text-brand-700 dark:text-brand-200 border border-brand-500/50 dark:border-brand-400/50 hover:bg-brand-500/10 disabled:opacity-60 transition"
            >
              {demoShortcutBusy ? 'Loading demo…' : 'Try the demo'}
            </button>
          </div>
        )}

        <p className="mt-12 text-center text-sm text-gray-500 dark:text-gray-400">
          Already have an account?{' '}
          <Link className="text-brand-700 dark:text-brand-300 hover:underline font-semibold" to="/login">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  )
}
