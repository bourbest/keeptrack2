import type { User } from '@src/types/user'
import { login as loginApi, logout as logoutApi, type Credentials } from '@src/api/auth-api'
import { AuthContext, type AuthContextValue } from '@src/contexts/auth-context'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useCurrentUserRefresh } from './AuthProvider-hooks'

const SESSION_STORAGE_KEY = 'keeptrack.session'

// A session saved by an older version (no permissions, no username) is dropped: the user signs in again.
const readSession = (): User | null => {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY)
    const user = raw ? (JSON.parse(raw) as User) : null
    return Array.isArray(user?.permissions) && typeof user.username === 'string' ? user : null
  } catch {
    return null
  }
}

const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(readSession)

  const login = useCallback(async (credentials: Credentials) => {
    const signedIn = await loginApi(credentials)
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(signedIn))
    setUser(signedIn)
  }, [])

  const logout = useCallback(() => {
    void logoutApi()
    localStorage.removeItem(SESSION_STORAGE_KEY)
    queryClient.clear()
    setUser(null)
  }, [queryClient])

  // Only while the same user is signed in: a sign-out (or another sign-in) during the call wins.
  const refreshUser = useCallback((refreshed: User) => {
    if (readSession()?.id !== refreshed.id) return
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(refreshed))
    setUser(refreshed)
  }, [])
  useCurrentUserRefresh(user, refreshUser)

  const value = useMemo<AuthContextValue>(() => ({ user, login, logout }), [user, login, logout])
  return <AuthContext value={value}>{children}</AuthContext>
}

export default AuthProvider
