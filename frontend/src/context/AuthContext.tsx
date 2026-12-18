/* eslint-disable react-refresh/only-export-components -- context module exports provider + consumer hook */
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useNavigate } from 'react-router-dom'

import {
  registerAccount,
  applyAuthenticatedEnvelope,
  loginWithCredentials,
  logoutRevokingRefreshServerSide,
  readPersistedAuthBootstrap,
  resendCode as requestResendCode,
  verifyLoginChallenge,
  verifyPhone,
} from '../api/client'
import { registerAuthExpiredNavigator } from '../auth/authExpiredNavigator'
import type {
  AuthCredentialsPayload,
  AuthenticatedUserSnippet,
  AuthRegisterPayload,
  AuthTokenEnvelopeResponse,
  ChallengeResponse,
  LoginResponse,
} from '../types'

interface AuthSessionContextValueShape {
  sessionBootstrapFinished: boolean
  authenticatedUser: AuthenticatedUserSnippet | null
  /** The open SMS challenge from signup or login, or null when none is pending. */
  pendingChallenge: ChallengeResponse | null
  /** Resolves to tokens (already applied) or a challenge to be completed with a code. */
  signInWithPassword: (payload: AuthCredentialsPayload) => Promise<LoginResponse>
  /** Creates the account and opens a signup challenge; no session is created until the code is verified. */
  signUpWithCredentials: (payload: AuthRegisterPayload) => Promise<ChallengeResponse>
  verifySignupCode: (code: string) => Promise<void>
  verifyLoginCode: (code: string) => Promise<void>
  /** Sends a fresh code for the pending challenge and replaces it with the new one. */
  resendCode: () => Promise<ChallengeResponse>
  clearPendingChallenge: () => void
  enterDemoSandboxSession: () => Promise<void>
  signOutAndClearStoredSession: () => Promise<void>
  demoCredentialsConfiguredOnBuild: boolean
  /** True when the signed-in mailbox is the shared sandbox demo account. */
  isDemoSession: boolean
}

const AuthSessionRuntimeContextBundle = createContext<AuthSessionContextValueShape | undefined>(
  undefined
)

interface AuthShellProperties {
  children: ReactNode
}

export const AuthProvider = ({ children }: AuthShellProperties) => {
  const navigateReplace = useNavigate()
  const [bootstrapFinishedHydration, setBootstrapFinishedHydration] = useState(false)
  const [authenticatedUser, setAuthenticatedUser] = useState<AuthenticatedUserSnippet | null>(
    null
  )

  useEffect(() => {
    const bootstrapTimerHandle = window.setTimeout(() => {
      const { accessToken, userSnapshot } = readPersistedAuthBootstrap()
      if (accessToken && userSnapshot) {
        setAuthenticatedUser(userSnapshot)
      }
      setBootstrapFinishedHydration(true)
    }, 0)
    return () => window.clearTimeout(bootstrapTimerHandle)
  }, [])

  useEffect(() => {
    function forwardExpiredNavigatorToRouter() {
      setAuthenticatedUser(null)
      navigateReplace('/login', { replace: true })
    }

    registerAuthExpiredNavigator(forwardExpiredNavigatorToRouter)
  }, [navigateReplace])

  const [pendingChallenge, setPendingChallenge] = useState<ChallengeResponse | null>(null)

  const completeWithTokens = useCallback((tokenEnvelope: AuthTokenEnvelopeResponse) => {
    const hydratedUserSnippet = applyAuthenticatedEnvelope(tokenEnvelope, null)
    setPendingChallenge(null)
    setAuthenticatedUser(hydratedUserSnippet)
  }, [])

  const signInWithPassword = useCallback(
    async (payload: AuthCredentialsPayload): Promise<LoginResponse> => {
      const loginResponse = await loginWithCredentials(payload)
      if (loginResponse.status === 'challenge_required') {
        setPendingChallenge(loginResponse)
      } else {
        completeWithTokens(loginResponse)
      }
      return loginResponse
    },
    [completeWithTokens]
  )

  const signUpWithCredentials = useCallback(
    async (payload: AuthRegisterPayload): Promise<ChallengeResponse> => {
      const signupChallenge = await registerAccount(payload)
      setPendingChallenge(signupChallenge)
      return signupChallenge
    },
    []
  )

  const verifySignupCode = useCallback(
    async (code: string) => {
      if (!pendingChallenge) {
        throw new Error('No verification is pending')
      }
      const tokenEnvelope = await verifyPhone({ challenge_token: pendingChallenge.challenge_token, code })
      completeWithTokens(tokenEnvelope)
    },
    [completeWithTokens, pendingChallenge]
  )

  const verifyLoginCode = useCallback(
    async (code: string) => {
      if (!pendingChallenge) {
        throw new Error('No verification is pending')
      }
      const tokenEnvelope = await verifyLoginChallenge({
        challenge_token: pendingChallenge.challenge_token,
        code,
      })
      completeWithTokens(tokenEnvelope)
    },
    [completeWithTokens, pendingChallenge]
  )

  const resendCode = useCallback(async (): Promise<ChallengeResponse> => {
    if (!pendingChallenge) {
      throw new Error('No verification is pending')
    }
    const refreshedChallenge = await requestResendCode(pendingChallenge.challenge_token)
    setPendingChallenge(refreshedChallenge)
    return refreshedChallenge
  }, [pendingChallenge])

  const clearPendingChallenge = useCallback(() => {
    setPendingChallenge(null)
  }, [])

  const signOutAndClearStoredSession = useCallback(async () => {
    await logoutRevokingRefreshServerSide()
    setAuthenticatedUser(null)
  }, [])

  const demoMailbox = import.meta.env.VITE_DEMO_EMAIL?.trim() ?? ''
  const demoPasswordPlain = import.meta.env.VITE_DEMO_PASSWORD ?? ''
  const demoCredentialsConfiguredOnBuild = demoMailbox !== '' && demoPasswordPlain !== ''
  const isDemoSession =
    demoMailbox !== '' &&
    authenticatedUser !== null &&
    authenticatedUser.email.toLowerCase() === demoMailbox.toLowerCase()

  const enterDemoSandboxSession = useCallback(async () => {
    if (!demoCredentialsConfiguredOnBuild) {
      throw new Error('Demo credentials are not configured. set VITE_DEMO_EMAIL and VITE_DEMO_PASSWORD')
    }
    const demoLoginResponse = await signInWithPassword({
      email: demoMailbox,
      password: demoPasswordPlain,
    })
    if (demoLoginResponse.status === 'challenge_required') {
      throw new Error('Demo account requires a verification code')
    }
  }, [demoCredentialsConfiguredOnBuild, demoMailbox, demoPasswordPlain, signInWithPassword])

  const outboundContextMemo = useMemo(
    (): AuthSessionContextValueShape => ({
      sessionBootstrapFinished: bootstrapFinishedHydration,
      authenticatedUser,
      pendingChallenge,
      signInWithPassword,
      signUpWithCredentials,
      verifySignupCode,
      verifyLoginCode,
      resendCode,
      clearPendingChallenge,
      enterDemoSandboxSession,
      signOutAndClearStoredSession,
      demoCredentialsConfiguredOnBuild,
      isDemoSession,
    }),
    [
      authenticatedUser,
      bootstrapFinishedHydration,
      clearPendingChallenge,
      pendingChallenge,
      resendCode,
      verifyLoginCode,
      verifySignupCode,
      demoCredentialsConfiguredOnBuild,
      enterDemoSandboxSession,
      isDemoSession,
      signInWithPassword,
      signOutAndClearStoredSession,
      signUpWithCredentials,
    ]
  )

  return (
    <AuthSessionRuntimeContextBundle.Provider value={outboundContextMemo}>
      {children}
    </AuthSessionRuntimeContextBundle.Provider>
  )
}

export const useAuthenticatedSession = (): AuthSessionContextValueShape => {
  const bundle = useContext(AuthSessionRuntimeContextBundle)
  if (!bundle) {
    throw new Error('useAuthenticatedSession must wrap AuthProvider')
  }
  return bundle
}
