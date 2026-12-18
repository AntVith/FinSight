import { Link } from 'react-router-dom'

import { OverviewCard } from '../OverviewCard/OverviewCard'

interface PlaceholderTileProps {
  label: string
  value: string
}

const PlaceholderTile = ({ label, value }: PlaceholderTileProps) => (
  <div className="rounded-[20px] bg-white/60 p-5 sm:p-6 dark:bg-gray-900/50 dark:ring-1 dark:ring-white/5">
    <p className="text-sm text-gray-400 dark:text-gray-500">{label}</p>
    <p className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-gray-400 sm:text-[32px] dark:text-gray-600">
      {value}
    </p>
  </div>
)

interface GhostCardProps {
  heading: string
  message: string
  headingId: string
}

const GhostCard = ({ heading, message, headingId }: GhostCardProps) => (
  <OverviewCard labelledBy={headingId}>
    <h2 id={headingId} className="text-xl font-semibold text-gray-950 dark:text-white">
      {heading}
    </h2>
    <div className="mt-5 grid min-h-32 place-items-center rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
      {message}
    </div>
  </OverviewCard>
)

/** First-run Overview for a user with no linked account: one prompt, muted zero tiles, ghost cards. */
export const OverviewEmptyState = () => (
  <div className="space-y-4 sm:space-y-6">
    <OverviewCard labelledBy="overview-empty-heading" className="px-6 py-14 text-center sm:py-20">
      <div className="mx-auto max-w-xl">
        <h2
          id="overview-empty-heading"
          className="text-3xl font-semibold leading-tight tracking-tight text-gray-950 sm:text-5xl dark:text-white"
        >
          Connect an account to see your money here.
        </h2>
        <p className="mt-4 text-base text-gray-500 sm:text-lg dark:text-gray-400">
          Link a bank through Plaid. It takes about a minute, and access is read-only.
        </p>
        <Link
          to="/connect"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-brand-600 px-7 py-3 text-base font-semibold text-white hover:bg-brand-700"
        >
          Connect an account
        </Link>
      </div>
    </OverviewCard>

    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <PlaceholderTile label="Cash" value="$0" />
      <PlaceholderTile label="Spent this month" value="$0" />
      <PlaceholderTile label="Left in budgets" value="No budgets" />
      <PlaceholderTile label="Credit owed" value="$0" />
    </div>

    <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
      <GhostCard headingId="empty-net-worth" heading="Net worth" message="Your net worth line appears after your first sync." />
      <GhostCard
        headingId="empty-budgets"
        heading="Budgets"
        message="Set a monthly limit to see how you are pacing. Budgets open after you connect an account."
      />
    </div>
  </div>
)
