import TemplateGlobal from '@src/components/Layout/TemplateGlobal'
import { useAuth } from '@src/contexts/auth-context'
import { Navigate, useLocation } from 'react-router-dom'

/** The authenticated chrome: without a session, sends the reader to /login and back here afterwards. */
const ProtectedRoute = () => {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />

  return <TemplateGlobal />
}

export default ProtectedRoute
