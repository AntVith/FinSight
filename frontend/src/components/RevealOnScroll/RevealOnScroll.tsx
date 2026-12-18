import type { ReactNode } from 'react'

import { useRevealOnScroll } from '../../hooks/useRevealOnScroll'

interface Props {
  children: ReactNode
  className?: string
}

/** Fades its children up once as they enter the viewport. */
export const RevealOnScroll = ({ children, className }: Props) => {
  const { ref, revealed, reducedMotion } = useRevealOnScroll()
  const motionClasses = reducedMotion
    ? ''
    : 'transition-all duration-700 ease-out motion-reduce:transition-none'
  const stateClasses = revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
  return (
    <div
      ref={ref}
      data-revealed={revealed}
      className={[motionClasses, stateClasses, className].filter(Boolean).join(' ')}
    >
      {children}
    </div>
  )
}
