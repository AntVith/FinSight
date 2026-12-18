import { useCallback, useSyncExternalStore } from 'react'

// Tailwind's md breakpoint; the tab strip and the mobile menu swap at this width.
export const MD_AND_UP_QUERY = '(min-width: 768px)'

/**
 * Tracks a CSS media query. When matchMedia is unavailable (older test runtimes),
 * `fallbackWhenUnsupported` is returned so callers pick the layout they assume by default.
 */
export const useMediaQuery = (query: string, fallbackWhenUnsupported = false): boolean => {
  const subscribe = useCallback(
    (onChange: () => void): (() => void) => {
      if (typeof window.matchMedia !== 'function') return () => {}
      const mediaQueryList = window.matchMedia(query)
      mediaQueryList.addEventListener('change', onChange)
      return () => mediaQueryList.removeEventListener('change', onChange)
    },
    [query]
  )

  const getSnapshot = (): boolean =>
    typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : fallbackWhenUnsupported

  return useSyncExternalStore(subscribe, getSnapshot, () => fallbackWhenUnsupported)
}
