import { createContext, useContext } from 'react'
import type { AppUser, UserContextValue } from './types'

export const UserContext = createContext<UserContextValue | null>(null)

/**
 * Full context value `{ user, logout }`. Throws outside `UserProvider` —
 * a silent `null` default would turn a wiring mistake into "no user
 * everywhere", which is much harder to diagnose.
 */
export const useUserContext = (): UserContextValue => {
  const ctx = useContext(UserContext)
  if (!ctx) throw new Error('A user hook was used outside of a <UserProvider>.')
  return ctx
}

/**
 * The current user — always present, since `UserProvider` only renders its
 * children once a user has resolved. Throws outside `UserProvider`.
 */
export const useAppUser = (): AppUser => useUserContext().user

/** The app's logout handler (required on the provider). Throws outside `UserProvider`. */
export const useLogout = (): (() => void) => useUserContext().logout
