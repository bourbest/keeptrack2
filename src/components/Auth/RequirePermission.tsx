import type { Permission } from '@keeptrack/shared/roles'
import { HttpError } from '@src/errors/http-error'
import ErrorPage from '@src/components/Error/ErrorPage'
import { Outlet } from 'react-router'
import { usePermissions } from './usePermissions'

interface RequirePermissionProps {
  permission: Permission
}

const FORBIDDEN = new HttpError('Forbidden', 403)

/** Layout route guarding its children: without the permission, the 403 error page in place, URL kept. */
const RequirePermission = ({ permission }: RequirePermissionProps) => {
  const { hasPermission } = usePermissions()

  return hasPermission(permission) ? <Outlet /> : <ErrorPage error={FORBIDDEN} />
}

export default RequirePermission
