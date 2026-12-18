import { useEffect } from 'react'

// Freezes page scroll while an overlay is open and restores the prior value on close.
export const useScrollLock = (active: boolean): void => {
  useEffect(() => {
    if (!active) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [active])
}
