import { useEffect, useState } from 'react'

const readMatch = (query: string, fallback: boolean): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : fallback

/** Tracks a CSS media query; returns `fallback` where matchMedia is unavailable (jsdom). */
export const useMediaQuery = (query: string, fallback = false): boolean => {
  const [matches, setMatches] = useState(() => readMatch(query, fallback))

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined
    const mediaQueryList = window.matchMedia(query)
    const handleChange = () => setMatches(mediaQueryList.matches)
    handleChange()
    mediaQueryList.addEventListener('change', handleChange)
    return () => mediaQueryList.removeEventListener('change', handleChange)
  }, [query])

  return matches
}
