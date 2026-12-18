import { vi } from 'vitest'
import type { Mock } from 'vitest'

type MatchMap = Record<string, boolean>

/** Installs a matchMedia stub; queries not listed in `matches` report false. */
export const stubMatchMedia = (matches: MatchMap = {}) => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: matches[query] ?? false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
}

export interface FakeObserver {
  callback: IntersectionObserverCallback
  observed: Element[]
  disconnect: Mock<() => void>
}

/** Installs an IntersectionObserver stub and returns the created instances. */
export const stubIntersectionObserver = (): FakeObserver[] => {
  const instances: FakeObserver[] = []
  class FakeIntersectionObserver {
    private readonly record: FakeObserver
    constructor(callback: IntersectionObserverCallback) {
      this.record = { callback, observed: [], disconnect: vi.fn<() => void>() }
      instances.push(this.record)
    }
    observe(element: Element) {
      this.record.observed.push(element)
    }
    unobserve() {}
    disconnect() {
      this.record.disconnect()
    }
  }
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  return instances
}

/** Builds a minimal entry for firing a fake observer callback. */
export const fakeEntry = (target: Element, isIntersecting: boolean): IntersectionObserverEntry =>
  ({ target, isIntersecting }) as IntersectionObserverEntry
