import { getCurrentUser } from '@src/api/auth-api'
import type { User } from '@src/types/user'
import { useEffect, useState } from 'react'

/**
 * Once at startup, when a session was kept in localStorage: asks the server for the user as it is now (rights, blocked
 * files, profile changed since the sign-in) and hands it to `onRefreshed`. A 401 opens the reconnection dialog, as any
 * call; other failures keep the stored user.
 */
export const useCurrentUserRefresh = (storedUser: User | null, onRefreshed: (user: User) => void) => {
  const [storedOnArrival] = useState(!!storedUser)

  useEffect(() => {
    if (!storedOnArrival) return
    let isCurrent = true
    getCurrentUser().then(
      (user) => {
        if (isCurrent) onRefreshed(user)
      },
      () => {
        // Best effort: a 401 already went through the reconnection dialog; anything else keeps the stored user.
      },
    )
    return () => {
      isCurrent = false
    }
  }, [storedOnArrival, onRefreshed])
}
