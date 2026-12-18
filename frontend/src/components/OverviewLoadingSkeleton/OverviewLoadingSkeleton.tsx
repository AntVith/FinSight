import { OverviewCard, SkeletonBlock } from '../OverviewCard/OverviewCard'

/** Page-level placeholder shaped like every Overview card, shown while the ledger first loads. */
export const OverviewLoadingSkeleton = () => (
  <div role="status" aria-label="Loading your dashboard" className="space-y-4 sm:space-y-6">
    <OverviewCard>
      <div className="flex min-h-8 items-center gap-4">
        <SkeletonBlock className="h-6 w-24 rounded-full" />
        <SkeletonBlock className="h-5 flex-1" />
      </div>
    </OverviewCard>

    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {[0, 1, 2, 3].map((slot) => (
        <OverviewCard key={slot}>
          <SkeletonBlock className="h-4 w-20" />
          <SkeletonBlock className="mt-3 h-8 w-28" />
        </OverviewCard>
      ))}
    </div>

    <OverviewCard>
      <SkeletonBlock className="h-4 w-20" />
      <SkeletonBlock className="mt-3 h-12 w-52" />
      <SkeletonBlock className="mt-6 h-48 w-full" />
    </OverviewCard>

    <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
      <OverviewCard>
        <SkeletonBlock className="h-4 w-24" />
        <div className="mt-5 space-y-5">
          {[0, 1, 2, 3].map((slot) => (
            <SkeletonBlock key={slot} className="h-3 w-full" />
          ))}
        </div>
      </OverviewCard>
      <OverviewCard>
        <SkeletonBlock className="h-4 w-32" />
        <SkeletonBlock className="mt-5 h-52 w-full" />
      </OverviewCard>
    </div>

    <OverviewCard>
      <SkeletonBlock className="h-4 w-20" />
      <SkeletonBlock className="mt-4 h-3 w-3/5" />
      <SkeletonBlock className="mt-4 h-3 w-4/5" />
    </OverviewCard>
  </div>
)
