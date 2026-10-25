import { UserProvider } from '@ds/ui'
import TemplateGlobal from '@src/components/Layout/TemplateGlobal'
import { useAuth } from '@src/contexts/auth-context'
import { Navigate, useLocation } from 'react-router-dom'

/** The authenticated chrome: without a session, sends the reader to /login and back here afterwards. */
const ProtectedRoute = () => {
  const { user, logout } = useAuth()
  const location = useLocation()

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />

  return (
    <UserProvider user={user} onLogout={logout}>
      <TemplateGlobal />
    </UserProvider>
  )
}

export default ProtectedRoute
