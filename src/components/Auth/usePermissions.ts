import type { Permission } from '@keeptrack/shared/roles'
import { useAuth } from '@src/contexts/auth-context'
import { useCallback } from 'react'

const NONE: Permission[] = []

/**
 * The signed-in user's permissions. Contextual rules (a client file's content, a document's owner) are named
 * predicates, written with their feature.
 */
export const usePermissions = () => {
  const { user } = useAuth()
  const permissions = user?.permissions ?? NONE

  const hasPermission = useCallback((permission: Permission) => permissions.includes(permission), [permissions])

  return { permissions, hasPermission }
}
