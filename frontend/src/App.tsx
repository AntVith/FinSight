import { useCallback } from 'react'
import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'

import { Navbar } from './components/Navbar/Navbar'
import { RequireAuthenticatedRouteBoundary } from './components/RequireAuth/RequireAuth'
import { RouteErrorBoundary } from './components/RouteErrorBoundary/RouteErrorBoundary'
import { ThemeProvider } from './context/ThemeContext'
import { LearnProvider } from './context/LearnContext'
import { AuthProvider, useAuthenticatedSession } from './context/AuthContext'
import { Account } from './views/Account'
import { AccountAppearance } from './views/AccountAppearance'
import { AccountBanks } from './views/AccountBanks'
import { AccountGeneral } from './views/AccountGeneral'
import { AccountPrivacy } from './views/AccountPrivacy'
import { AccountSecurity } from './views/AccountSecurity'
import { Connect } from './views/Connect'
import { Dashboard } from './views/Dashboard'
import { DashboardBudgets } from './views/DashboardBudgets'
import { DashboardLearn } from './views/DashboardLearn'
import { DashboardLearnLesson } from './views/DashboardLearnLesson'
import { DashboardOverview } from './views/DashboardOverview'
import { DashboardTransactions } from './views/DashboardTransactions'
import { Landing } from './views/Landing'
import { Login } from './views/Login'
import { PrivacyPolicy } from './views/PrivacyPolicy'
import { Register } from './views/Register'
import { Terms } from './views/Terms'

const marketingPathnameCollection = new Set(['/', '/login', '/register', '/terms', '/privacy'])

/** Mounts learn state only for signed-in users so visitors never trigger learn API calls. */
const LearnScope = ({ children }: { children: ReactNode }) => {
  const { authenticatedUser } = useAuthenticatedSession()
  return authenticatedUser ? <LearnProvider>{children}</LearnProvider> : <>{children}</>
}

export const AppRoutesTree = () => {
  const locationPathname = useLocation().pathname
  const navigate = useNavigate()
  const {
    authenticatedUser,
    signOutAndClearStoredSession,
  } = useAuthenticatedSession()

  const presentationVariant = marketingPathnameCollection.has(locationPathname)
    ? 'marketing'
    : 'application'

  const handleTerminateApplicationSession = useCallback(async () => {
    // Navigate first so RequireAuth unmounts before authenticatedUser becomes null.
    navigate('/', { replace: true })
    await signOutAndClearStoredSession()
  }, [navigate, signOutAndClearStoredSession])

  return (
    <LearnScope>
      <div className="sticky top-0 z-50">
        <Navbar
          presentationVariant={presentationVariant}
          authenticatedUserMailbox={authenticatedUser?.email}
          onTerminateSessionClicked={
            presentationVariant === 'application' ? handleTerminateApplicationSession : undefined
          }
        />
      </div>
      <RouteErrorBoundary>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route
            path="/account"
            element={
              <RequireAuthenticatedRouteBoundary>
                <Account />
              </RequireAuthenticatedRouteBoundary>
            }
          >
            <Route index element={<AccountGeneral />} />
            <Route path="banks" element={<AccountBanks />} />
            <Route path="appearance" element={<AccountAppearance />} />
            <Route path="privacy" element={<AccountPrivacy />} />
            <Route path="security" element={<AccountSecurity />} />
          </Route>
          <Route
            path="/connect"
            element={
              <RequireAuthenticatedRouteBoundary>
                <Connect />
              </RequireAuthenticatedRouteBoundary>
            }
          />
          <Route
            path="/dashboard"
            element={
              <RequireAuthenticatedRouteBoundary>
                <Dashboard />
              </RequireAuthenticatedRouteBoundary>
            }
          >
            <Route index element={<DashboardOverview />} />
            <Route path="transactions" element={<DashboardTransactions />} />
            <Route path="accounts" element={<Navigate to="/account/banks" replace />} />
            <Route path="budgets" element={<DashboardBudgets />} />
            <Route path="learn" element={<DashboardLearn />} />
            <Route path="learn/:lessonId" element={<DashboardLearnLesson />} />
          </Route>
        </Routes>
      </RouteErrorBoundary>
    </LearnScope>
  )

}

export const App = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRoutesTree />
      </AuthProvider>
    </ThemeProvider>
  )
}
