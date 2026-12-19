import { useCallback, useContext } from 'react'
import type { ReactNode } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'

import { Navbar } from './components/Navbar/Navbar'
import { RequireAuthenticatedRouteBoundary } from './components/RequireAuth/RequireAuth'
import { RouteErrorBoundary } from './components/RouteErrorBoundary/RouteErrorBoundary'
import { ThemeContext, ThemeProvider } from './context/ThemeContext'
import { LearnProvider } from './context/LearnContext'
import { AuthProvider, useAuthenticatedSession } from './context/AuthContext'
import { Connect } from './views/Connect'
import { Dashboard } from './views/Dashboard'
import { DashboardAccounts } from './views/DashboardAccounts'
import { DashboardBudgets } from './views/DashboardBudgets'
import { DashboardLearn } from './views/DashboardLearn'
import { DashboardLearnLesson } from './views/DashboardLearnLesson'
import { DashboardOverview } from './views/DashboardOverview'
import { DashboardTransactions } from './views/DashboardTransactions'
import { Landing } from './views/Landing'
import { Login } from './views/Login'
import { Register } from './views/Register'

const marketingPathnameCollection = new Set(['/', '/login', '/register'])

/** Mounts learn state only for signed-in users so visitors never trigger learn API calls. */
const LearnScope = ({ children }: { children: ReactNode }) => {
  const { authenticatedUser } = useAuthenticatedSession()
  return authenticatedUser ? <LearnProvider>{children}</LearnProvider> : <>{children}</>
}

export const AppRoutesTree = () => {
  const locationPathname = useLocation().pathname
  const navigate = useNavigate()
  const resolvedThemeLayer = useContext(ThemeContext)

  if (!resolvedThemeLayer) {
    throw new Error('ThemeProvider must wrap AppRoutesTree before render')
  }

  const { isDark, toggleDark } = resolvedThemeLayer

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
          isDarkAppearance={isDark}
          onToggleAppearance={toggleDark}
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
            <Route path="accounts" element={<DashboardAccounts />} />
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
