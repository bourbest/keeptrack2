import type { AppUser } from '@ds/ui'
import type { Credentials } from '@src/api/auth-api'
import { createContext, useContext } from 'react'

export interface AuthContextValue {
  user: AppUser | null
  /** Resolves `false` on bad credentials. */
  login: (credentials: Credentials) => Promise<boolean>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth was used outside of an <AuthProvider>.')
  return ctx
}
