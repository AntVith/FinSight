import { act } from '@testing-library/react'
import { vi } from 'vitest'

type Listener = () => void

interface FakeMediaQueryList {
  matches: boolean
  media: string
  addEventListener: (type: 'change', listener: Listener) => void
  removeEventListener: (type: 'change', listener: Listener) => void
}

const listeners = new Set<Listener>()
let viewportWidth = 1280

const matchesQuery = (query: string): boolean => {
  const minimum = /min-width:\s*(\d+)px/.exec(query)
  if (minimum) return viewportWidth >= Number(minimum[1])
  const maximum = /max-width:\s*(\d+)px/.exec(query)
  if (maximum) return viewportWidth <= Number(maximum[1])
  return false
}

// Installs a matchMedia stub that understands min-width and max-width queries.
export const installViewport = (width: number): void => {
  viewportWidth = width
  listeners.clear()
  vi.stubGlobal('matchMedia', (query: string): FakeMediaQueryList => ({
    get matches() {
      return matchesQuery(query)
    },
    media: query,
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
  }))
}

// Resizes the fake viewport and notifies subscribers, like a real resize across a breakpoint.
export const resizeViewport = (width: number): void => {
  viewportWidth = width
  act(() => {
    listeners.forEach((listener) => listener())
  })
}

// Removes the stub so the app falls back to its no-matchMedia (desktop) default.
export const resetViewport = (): void => {
  listeners.clear()
  vi.stubGlobal('matchMedia', undefined)
}
