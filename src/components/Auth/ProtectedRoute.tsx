import TemplateGlobal from '@src/components/Layout/TemplateGlobal'
import { loginPaths } from '@src/containers/Login/login-paths'
import { useAuth } from '@src/contexts/auth-context'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router'

/**
 * The authenticated chrome: without a session, sends the reader to /login and back here afterwards. A session lost
 * while here can only be a sign-out: the next sign-in, maybe another user's, starts from the dashboard.
 */
const ProtectedRoute = () => {
  const { user } = useAuth()
  const location = useLocation()
  const [signedInOnArrival] = useState(!!user)

  if (!user) {
    return <Navigate to={loginPaths.login()} replace state={signedInOnArrival ? undefined : { from: location }} />
  }

  return <TemplateGlobal />
}

export default ProtectedRoute
