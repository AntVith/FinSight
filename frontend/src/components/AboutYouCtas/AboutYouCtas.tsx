import { useState } from 'react'

import { useLearn } from '../../context/LearnContext'
import type { IncomeBand, LearnProfilePatch } from '../../types'

const BAND_LABELS: Record<IncomeBand, string> = {
  under_2k: 'Under $2,000',
  '2k_4k': '$2,000 to $4,000',
  '4k_6k': '$4,000 to $6,000',
  '6k_9k': '$6,000 to $9,000',
  '9k_plus': '$9,000 or more',
}

type FieldKey = 'monthly_income_band' | 'has_children' | 'has_student_loans'

const BAND_OPTIONS = Object.keys(BAND_LABELS) as IncomeBand[]

const yesNo = (value: boolean): string => (value ? 'Yes' : 'No')

interface RowProps {
  title: string
  summary: string
  prompt: string
  answer: string | null
  editing: boolean
  onEdit: () => void
  onRemove: () => void
  onSkip: () => void
  children: React.ReactNode
}

const CtaRow = ({ title, summary, prompt, answer, editing, onEdit, onRemove, onSkip, children }: RowProps) => (
  <li className="py-3 first:pt-0 last:pb-0">
    {answer !== null && !editing ? (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="min-w-0 flex-1 text-sm text-slate-700 dark:text-gray-300">
          <span className="font-medium text-slate-900 dark:text-white">{summary}:</span> {answer}
        </span>
        <button type="button" onClick={onEdit} className="text-sm text-brand-700 dark:text-brand-300 underline">
          Edit
        </button>
        <button type="button" onClick={onRemove} className="text-sm text-slate-600 dark:text-gray-400 underline">
          Remove
        </button>
      </div>
    ) : (
      <div className="space-y-2">
        <p className="font-medium text-slate-900 dark:text-white">{title}</p>
        <p className="text-sm text-slate-600 dark:text-gray-400">{prompt}</p>
        {children}
        <button type="button" onClick={onSkip} className="text-sm text-slate-600 dark:text-gray-400 underline">
          Skip for now
        </button>
      </div>
    )}
  </li>
)

/** AboutYouCtas collects optional answers that tailor Learn; every one can be skipped, edited or removed. */
export const AboutYouCtas = () => {
  const { profile, updateProfile } = useLearn()
  const [editing, setEditing] = useState<FieldKey | null>(null)
  const [skipped, setSkipped] = useState<FieldKey[]>([])
  const [pendingBand, setPendingBand] = useState<IncomeBand | ''>('')

  const save = async (patch: LearnProfilePatch) => {
    await updateProfile(patch)
    setEditing(null)
  }
  const skip = (key: FieldKey) => {
    setEditing(null)
    setSkipped((previous) => [...previous, key])
  }
  const isSkipped = (key: FieldKey) => skipped.includes(key) && profile[key] === null

  const yesNoButtons = (key: 'has_children' | 'has_student_loans') => (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => void save({ [key]: true })}
        className="rounded-md border border-slate-300 bg-white text-slate-900 dark:border-white/15 dark:bg-gray-900 dark:text-gray-100 px-3 py-1 text-sm"
      >
        Yes
      </button>
      <button
        type="button"
        onClick={() => void save({ [key]: false })}
        className="rounded-md border border-slate-300 bg-white text-slate-900 dark:border-white/15 dark:bg-gray-900 dark:text-gray-100 px-3 py-1 text-sm"
      >
        No
      </button>
    </div>
  )

  const rows: Array<{
    key: FieldKey
    title: string
    summary: string
    prompt: string
    answer: string | null
    body: React.ReactNode
  }> = [
    {
      key: 'monthly_income_band',
      title: 'Add your income to get the most out of Learn',
      summary: 'Monthly income',
      prompt: 'Pick the range your monthly income falls in. It tailors examples and nothing else.',
      answer: profile.monthly_income_band ? BAND_LABELS[profile.monthly_income_band] : null,
      body: (
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="learn-income-band">
            Monthly income range
          </label>
          <select
            id="learn-income-band"
            value={pendingBand}
            onChange={(event) => setPendingBand(event.target.value as IncomeBand | '')}
            className="max-w-full min-w-0 rounded-md border border-slate-300 bg-white text-slate-900 dark:border-white/15 dark:bg-gray-900 dark:text-gray-100 px-2 py-1"
          >
            <option value="">Choose a range</option>
            {BAND_OPTIONS.map((band) => (
              <option key={band} value={band}>
                {BAND_LABELS[band]}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={pendingBand === ''}
            onClick={() => pendingBand !== '' && void save({ monthly_income_band: pendingBand })}
            className="rounded-md bg-brand-600 px-3 py-1 text-sm text-white disabled:opacity-50"
          >
            Save
          </button>
        </div>
      ),
    },
    {
      key: 'has_children',
      title: 'Do you have children?',
      summary: 'Children',
      prompt: 'We will suggest lessons that may be relevant to you.',
      answer: profile.has_children === null ? null : yesNo(profile.has_children),
      body: yesNoButtons('has_children'),
    },
    {
      key: 'has_student_loans',
      title: 'Do you have student loans?',
      summary: 'Student loans',
      prompt: 'We will suggest lessons that may be relevant to you.',
      answer: profile.has_student_loans === null ? null : yesNo(profile.has_student_loans),
      body: yesNoButtons('has_student_loans'),
    },
  ]

  const visibleRows = rows.filter((row) => !isSkipped(row.key))
  if (visibleRows.length === 0) {
    // Keep the anchor alive so links to #about-you still land and skipped questions can be reopened.
    return (
      <section id="about-you" aria-label="About you" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-900">
        <button type="button" onClick={() => setSkipped([])} className="text-sm text-brand-700 dark:text-brand-300 underline">
          About you: answer optional questions
        </button>
      </section>
    )
  }

  return (
    <section id="about-you" aria-label="About you" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-900">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">About you</h2>
      <p className="text-sm text-slate-600 dark:text-gray-400">All optional. You can change or remove any answer at any time.</p>
      <ul className="divide-y divide-slate-200 dark:divide-white/10">
        {visibleRows.map((row) => (
          <CtaRow
            key={row.key}
            title={row.title}
            summary={row.summary}
            prompt={row.prompt}
            answer={row.answer}
            editing={editing === row.key}
            onEdit={() => setEditing(row.key)}
            onRemove={() => void save({ [row.key]: null })}
            onSkip={() => skip(row.key)}
          >
            {row.body}
          </CtaRow>
        ))}
      </ul>
    </section>
  )
}
