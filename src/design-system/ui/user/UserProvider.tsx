import { useMemo, type ReactNode } from 'react'
import { UserContext } from './context'
import type { AppUser, UserContextValue } from './types'

export interface UserProviderProps {
  /**
   * The authenticated, already-resolved user. Required: the app renders this
   * provider only once it has a user, so everything below can treat the user as
   * non-null. Don't mount the provider (or the UI under it) before then.
   */
  user: AppUser
  /**
   * Logout handler for the profile menu and any other user-session UI. Required:
   * the profile menu always renders a Logout item. The library only transports
   * it — token clearing stays app-side. Pass a stable reference to keep the
   * context value identity stable.
   */
  onLogout: () => void
  children: ReactNode
}

/**
 * One provider, wired once per app, above everything that needs user context.
 * Auth stays app-side — the app supplies an already-resolved `user`; the
 * library only makes it available to `@ds/ui` components via the user hooks.
 *
 * The app is responsible for not mounting this provider (or the UI under it)
 * until the user has resolved, which is what lets the context user be non-null.
 */
const UserProvider = ({ user, onLogout, children }: UserProviderProps) => {
  const value = useMemo<UserContextValue>(
    () => ({ user, logout: onLogout }),
    [user, onLogout],
  )

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>
}

export default UserProvider
