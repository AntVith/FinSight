interface Props {
  done: number
  total: number
  size?: number
}

/** ProgressRing is a decorative ring with an n/m label; callers expose the same figures as text. */
export const ProgressRing = ({ done, total, size = 30 }: Props) => {
  const radius = 11
  const circumference = 2 * Math.PI * radius
  const fraction = total > 0 ? Math.min(1, done / total) : 0
  return (
    <span aria-hidden="true" className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 30 30" className="-rotate-90">
        <circle cx="15" cy="15" r={radius} fill="none" strokeWidth="4" className="stroke-slate-200 dark:stroke-gray-700" />
        <circle
          cx="15"
          cy="15"
          r={radius}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          className="stroke-emerald-500 motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500"
        />
      </svg>
    </span>
  )
}
