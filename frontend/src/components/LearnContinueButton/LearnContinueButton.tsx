import { Link } from 'react-router-dom'

import { FOCUS_RING } from '../../utils/focusRing'

interface Props {
  to: string
  label: string
  /** Extra text for wider screens; below sm it stays in the accessible name but is not shown. */
  labelSuffix?: string
  /** Primary is filled; outline suits a second action next to a primary one. */
  variant?: 'primary' | 'outline'
  /** Router state passed to the link, for example to focus the next page's heading. */
  state?: { focusHeading: boolean }
}

const VARIANT_CLASSES = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 dark:bg-brand-400 dark:text-brand-950 dark:hover:bg-brand-300',
  outline:
    'border border-brand-700 bg-white text-brand-900 hover:bg-brand-50 dark:border-brand-300 dark:bg-gray-900 dark:text-brand-200 dark:hover:bg-gray-800',
}

/** LearnContinueButton is a 44px inline link-button; never full width. */
export const LearnContinueButton = ({ to, label, labelSuffix, variant = 'primary', state }: Props) => (
  <Link
    to={to}
    state={state}
    className={`inline-flex min-h-11 w-auto shrink-0 items-center justify-center rounded-md px-4 py-2 text-sm font-medium ${FOCUS_RING} ${VARIANT_CLASSES[variant]}`}
  >
    {label}
    {labelSuffix && <span className="max-sm:sr-only">{labelSuffix}</span>}
  </Link>
)
