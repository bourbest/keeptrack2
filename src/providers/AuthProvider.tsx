import type { AppUser } from '@ds/ui'
import { login as loginApi, type Credentials } from '@src/api/auth-api'
import { AuthContext, type AuthContextValue } from '@src/contexts/auth-context'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState, type ReactNode } from 'react'

const SESSION_STORAGE_KEY = 'keeptrack.session'

const readSession = (): AppUser | null => {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as AppUser) : null
  } catch {
    return null
  }
}

const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<AppUser | null>(readSession)

  const login = useCallback(async (credentials: Credentials) => {
    const signedIn = await loginApi(credentials)
    if (!signedIn) return false
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(signedIn))
    setUser(signedIn)
    return true
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_STORAGE_KEY)
    queryClient.clear()
    setUser(null)
  }, [queryClient])

  const value = useMemo<AuthContextValue>(() => ({ user, login, logout }), [user, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
