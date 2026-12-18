import { LEVELS } from '../../utils/learnLevels'
import type { LearnLevel } from '../../utils/learnLevels'

interface Props {
  levelId: LearnLevel['id']
  size?: number
  className?: string
}

const LEAF = '#22c55e'
const TRUNK = '#92400e'

const Stage = ({ levelId }: { levelId: LearnLevel['id'] }) => {
  switch (levelId) {
    case 'sprout':
      return (
        <>
          <path d="M32 54V38" stroke={TRUNK} strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="25" cy="35" rx="7" ry="4" fill={LEAF} transform="rotate(-25 25 35)" />
          <ellipse cx="39" cy="35" rx="7" ry="4" fill={LEAF} transform="rotate(25 39 35)" />
        </>
      )
    case 'seedling':
      return (
        <>
          <path d="M32 54V30" stroke={TRUNK} strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="24" cy="38" rx="8" ry="4.5" fill={LEAF} transform="rotate(-25 24 38)" />
          <ellipse cx="40" cy="34" rx="8" ry="4.5" fill={LEAF} transform="rotate(25 40 34)" />
          <ellipse cx="32" cy="26" rx="6" ry="4" fill={LEAF} />
        </>
      )
    case 'sapling':
      return (
        <>
          <path d="M32 56V26" stroke={TRUNK} strokeWidth="4" strokeLinecap="round" />
          <circle cx="32" cy="22" r="11" fill={LEAF} />
          <circle cx="23" cy="30" r="7" fill={LEAF} />
          <circle cx="41" cy="30" r="7" fill={LEAF} />
        </>
      )
    case 'young_tree':
      return (
        <>
          <path d="M32 58V30" stroke={TRUNK} strokeWidth="6" strokeLinecap="round" />
          <circle cx="32" cy="20" r="14" fill={LEAF} />
          <circle cx="20" cy="30" r="9" fill={LEAF} />
          <circle cx="44" cy="30" r="9" fill={LEAF} />
        </>
      )
    case 'money_tree':
      return (
        <>
          <path d="M32 58V30" stroke={TRUNK} strokeWidth="7" strokeLinecap="round" />
          <circle cx="32" cy="19" r="15" fill={LEAF} />
          <circle cx="18" cy="30" r="10" fill={LEAF} />
          <circle cx="46" cy="30" r="10" fill={LEAF} />
          <circle cx="32" cy="14" r="5" fill="#facc15" />
          <circle cx="20" cy="28" r="4" fill="#facc15" />
          <circle cx="44" cy="28" r="4" fill="#facc15" />
          <circle cx="32" cy="30" r="4" fill="#facc15" />
        </>
      )
  }
}

/** LevelIcon draws the Learn level as a plant, from sprout to money tree. */
export const LevelIcon = ({ levelId, size = 48, className }: Props) => {
  const level = LEVELS.find((candidate) => candidate.id === levelId) ?? LEVELS[0]
  return (
    <svg
      role="img"
      aria-label={level.name}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
    >
      <rect x="14" y="54" width="36" height="5" rx="2.5" fill="#a16207" opacity="0.5" />
      <Stage levelId={level.id} />
    </svg>
  )
}
