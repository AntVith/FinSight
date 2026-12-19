import { Link } from 'react-router-dom'

interface Props {
  to: string
  label: string
}

/** LearnContinueButton is a small inline link-button; never full width. */
export const LearnContinueButton = ({ to, label }: Props) => (
  <Link
    to={to}
    className="inline-flex w-auto shrink-0 items-center rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
  >
    {label}
  </Link>
)
