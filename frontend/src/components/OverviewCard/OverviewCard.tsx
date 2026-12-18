import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  labelledBy?: string
  id?: string
  className?: string
}

/** The shared white, 20px-radius card shell used across the Overview. */
export const OverviewCard = ({ children, labelledBy, id, className = '' }: Props) => (
  <section
    id={id}
    aria-labelledby={labelledBy}
    className={`rounded-[20px] bg-white p-5 shadow-sm sm:p-6 dark:bg-gray-900 dark:shadow-none dark:ring-1 dark:ring-white/10 ${className}`}
  >
    {children}
  </section>
)

/** Pulsing placeholder block; motion is dropped under reduced motion. */
interface SkeletonProps {
  className?: string
}

export const SkeletonBlock = ({ className = '' }: SkeletonProps) => (
  <div aria-hidden className={`rounded-xl bg-gray-100 motion-safe:animate-pulse dark:bg-gray-800 ${className}`} />
)
