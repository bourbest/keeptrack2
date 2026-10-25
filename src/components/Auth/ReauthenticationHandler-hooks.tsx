import { setReauthenticate } from '@src/api/session'
import { useAuth } from '@src/contexts/auth-context'
import { useOpenDialog } from '@src/contexts/dialog-context'
import { useEffect } from 'react'
import ReauthenticationDialog from './ReauthenticationDialog'

/**
 * While signed in, answers the 401s of `withSession` with the reconnection dialog. Giving up signs out, which sends
 * the user to the login page.
 */
export const useReauthenticationHandler = () => {
  const { user, login, logout } = useAuth()
  const openDialog = useOpenDialog()

  useEffect(() => {
    if (!user) return
    return setReauthenticate(async () => {
      const signedIn = await openDialog<boolean>(
        (close) => <ReauthenticationDialog user={user} login={login} close={close} />,
        { dismissible: false },
      )
      if (!signedIn) logout()
      return !!signedIn
    })
  }, [user, login, logout, openDialog])
}
