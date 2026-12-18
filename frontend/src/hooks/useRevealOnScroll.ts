import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

import { usePrefersReducedMotion } from './usePrefersReducedMotion'

interface RevealOnScrollState {
  ref: RefObject<HTMLDivElement | null>
  revealed: boolean
  reducedMotion: boolean
}

/**
 * Reports `revealed` once the element first enters the viewport. Content is shown
 * immediately when motion is reduced or IntersectionObserver is unavailable, so
 * nothing stays hidden.
 */
export const useRevealOnScroll = (): RevealOnScrollState => {
  const ref = useRef<HTMLDivElement | null>(null)
  const reducedMotion = usePrefersReducedMotion()
  const observerSupported = typeof IntersectionObserver !== 'undefined'
  const [entered, setEntered] = useState(false)
  const revealed = entered || reducedMotion || !observerSupported

  useEffect(() => {
    const element = ref.current
    if (revealed || !element) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setEntered(true)
          observer.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [revealed])

  return { ref, revealed, reducedMotion }
}
