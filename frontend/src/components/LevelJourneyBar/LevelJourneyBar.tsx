import { LEVELS, levelForXp } from '../../utils/learnLevels'
import { LevelIcon } from '../LevelIcon/LevelIcon'

interface Props {
  xp: number
}

const JOURNEY_MAX_XP = LEVELS[LEVELS.length - 1].minXp

const percentOfJourney = (xpValue: number): number => Math.min(100, (xpValue / JOURNEY_MAX_XP) * 100)

/**
 * LevelJourneyBar shows all five tree stages on one 0 to 135 XP bar. It owns a
 * full row: the label row height is em based so it grows with text size, and
 * labels never share space with the XP text above it.
 */
export const LevelJourneyBar = ({ xp }: Props) => {
  const { level, next, xp: safeXp } = levelForXp(xp)
  const valueText = next
    ? `${safeXp} XP, ${next.minXp - safeXp} XP to ${next.name}`
    : `${safeXp} XP, top level reached`

  return (
    <div className="mx-4">
      <div className="relative h-[30px]">
        <div
          role="progressbar"
          aria-label="Level progress"
          aria-valuemin={0}
          aria-valuemax={JOURNEY_MAX_XP}
          aria-valuenow={Math.min(safeXp, JOURNEY_MAX_XP)}
          aria-valuetext={valueText}
          className="absolute inset-x-0 top-[11px] h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-gray-700"
        >
          <div
            data-testid="journey-fill"
            className="h-full rounded-full bg-brand-600 dark:bg-brand-400 motion-safe:transition-[width] motion-safe:duration-500"
            style={{ width: `${percentOfJourney(safeXp)}%` }}
          />
        </div>
        {LEVELS.map((stage) => {
          const reached = safeXp >= stage.minXp
          const current = stage.id === level.id
          return (
            <div
              key={stage.id}
              data-testid={`journey-stop-${stage.id}`}
              aria-current={current ? 'step' : undefined}
              className={`absolute top-0 grid h-[30px] w-[30px] -translate-x-1/2 place-items-center rounded-full border-2 bg-white dark:bg-gray-900 ${reached ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-950' : 'border-slate-300 opacity-60 dark:border-gray-600'} ${current ? 'ring-4 ring-brand-200 dark:ring-brand-400/30' : ''}`}
              style={{ left: `${percentOfJourney(stage.minXp)}%` }}
            >
              <LevelIcon levelId={stage.id} size={22} />
            </div>
          )
        })}
      </div>
      <div aria-hidden="true" className="relative mt-1.5 h-[3.4em] text-xs">
        {LEVELS.map((stage, index) => {
          const current = stage.id === level.id
          const first = index === 0
          const last = index === LEVELS.length - 1
          const position = first
            ? 'left-[-8px] text-left'
            : last
              ? 'right-[-8px] text-right'
              : '-translate-x-1/2 text-center'
          return (
            <span
              key={stage.id}
              data-testid={`journey-label-${stage.id}`}
              className={`absolute top-0 whitespace-nowrap leading-[1.3] ${position} ${current ? 'block font-semibold text-slate-900 dark:text-white' : 'hidden text-slate-600 min-[48rem]:block dark:text-gray-400'}`}
              style={first || last ? undefined : { left: `${percentOfJourney(stage.minXp)}%` }}
            >
              {stage.name}
              <small className="block text-[length:inherit] font-normal text-slate-600 dark:text-gray-400">
                {stage.minXp} XP
              </small>
            </span>
          )
        })}
      </div>
    </div>
  )
}
