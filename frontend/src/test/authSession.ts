import { vi } from 'vitest'

import type { AuthenticatedUserSnippet } from '../types'

/** Mutable stand-in for the value returned by useAuthenticatedSession, shared via vi.hoisted. */
export interface FakeAuthSession {
  sessionBootstrapFinished: boolean
  authenticatedUser: AuthenticatedUserSnippet | null
  signInWithPassword: ReturnType<typeof vi.fn>
  signUpWithCredentials: ReturnType<typeof vi.fn>
  enterDemoSandboxSession: ReturnType<typeof vi.fn>
  signOutAndClearStoredSession: ReturnType<typeof vi.fn>
  demoCredentialsConfiguredOnBuild: boolean
  isDemoSession: boolean
}
