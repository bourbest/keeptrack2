import TemplateGlobal from '@src/components/Layout/TemplateGlobal'
import { loginPaths } from '@src/containers/Login/login-paths'
import { useAuth } from '@src/contexts/auth-context'
import { Navigate, useLocation } from 'react-router'

/** The authenticated chrome: without a session, sends the reader to /login and back here afterwards. */
const ProtectedRoute = () => {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) return <Navigate to={loginPaths.login()} replace state={{ from: location }} />

  return <TemplateGlobal />
}

export default ProtectedRoute
