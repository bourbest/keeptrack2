import { usePermissions } from '@src/components/Auth/usePermissions'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { Navigate, useLocation } from 'react-router'
import { clientPaths } from '../client-paths'

/** The file's index: the notes tab when the user may read the content (the caller's `from` goes along), else nothing. */
const ClientTabRedirect = () => {
  const clientId = useRouteParam('clientId')
  const state: unknown = useLocation().state
  const { hasPermission } = usePermissions()

  if (!hasPermission('clientFiles.readContent')) return null
  return <Navigate to={clientPaths.notes(clientId)} replace state={state} />
}

export default ClientTabRedirect
