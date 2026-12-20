import { Link } from 'react-router-dom'

interface Props {
  to: string
  label: string
}

/** LearnContinueButton is a 44px inline link-button; never full width. */
export const LearnContinueButton = ({ to, label }: Props) => (
  <Link
    to={to}
    className="inline-flex min-h-[44px] w-auto shrink-0 items-center rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:bg-brand-400 dark:text-brand-950 dark:hover:bg-brand-300"
  >
    {label}
  </Link>
)
