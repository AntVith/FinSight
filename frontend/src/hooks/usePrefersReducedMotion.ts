import { useMediaQuery } from './useMediaQuery'

/** True when the visitor asks the OS or browser to reduce motion. */
export const usePrefersReducedMotion = (): boolean =>
  useMediaQuery('(prefers-reduced-motion: reduce)', false)
