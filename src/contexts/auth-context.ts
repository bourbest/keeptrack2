import type { User } from '@src/types/user'
import type { Credentials } from '@src/api/auth-api'
import { createContext, use } from 'react'

export interface AuthContextValue {
  user: User | null
  /** Throws a `TranslatedError` when refused (bad credentials, disabled account). */
  login: (credentials: Credentials) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export const useAuth = (): AuthContextValue => {
  const ctx = use(AuthContext)
  if (!ctx) throw new Error('useAuth was used outside of an <AuthProvider>.')
  return ctx
}
